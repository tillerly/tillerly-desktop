import { Injectable } from '@nestjs/common';
import type { Unnamed } from '../../tenancy/tenancy.types';
import type { PageSlice } from '../../common/common.interface';
import type { PageQuery } from '../../common/common.types';
import { PaginationUtils } from '../../common/utils/pagination.utils';
import { Prisma } from '../../generated/prisma/client';
import { PeriodSqlUtils } from '../../prisma/utils/period-sql.utils';
import { spendRowsSchema } from '../views/views.validators';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RunLifecycleMapper, runStatusOfSelect } from '../run-lifecycle.mapper';
import { RunLogRepository } from '../run-log.repository';
import { FINISHED_RUN_STATUSES } from '../runs.constants';
import type { RunStatusOf } from '../runs.interface';
import {
  runLogSelect,
  runSpanSelect,
  waitingReasonSelect,
  RunViewMapper,
  ticketRunFactSelect,
  activeTicketRunSelect,
  runHostOrder,
  runHostSelect,
  runViewSelect,
  triageRunSelect,
} from '../views/run-view.mapper';
import { RunViewsRepository } from '../views/run-views.repository';
import { MAX_LOG_LINES } from '../views/views.constants';
import type {
  BuilderTicketRunRefs,
  CostWindows,
  SpendQuery,
  SpendRow,
  RunSpan,
  TicketRunFact,
  ActiveTicketRun,
  LogsFilter,
  RunFilter,
  WaitingReason,
} from '../views/views.interface';
import type { MemberFigure, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { ACTIVE, SHOWN_TRIAGE } from './prisma-run.queries';
import type { SessionStopView } from '../../work/stops/stops.types';
import type {
  CostTotals,
  RunDetailView,
  RunLogView,
  RunView,
  TriageRunView,
} from '../views/views.types';

// The Prisma implementation of `RunViewsRepository`: the pages of sessions and of triages, one run
// with its stop and its prompt, its log, the cost totals, the waiting reasons, a project's last
// successful triage, Outcomes' reads (`spendWithin`, `ofBuilderTickets`, `spansOf`) and the removal
// of a triage, its log deleted through `RunLogRepository` in the same transaction.
@Injectable()
export class PrismaRunViewsRepository extends RunViewsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: RunViewMapper,
    private readonly lifecycle: RunLifecycleMapper,
    private readonly pages: PaginationUtils,
    private readonly transactions: PrismaTransactions,
    private readonly runLogs: RunLogRepository,
    private readonly optional: OptionalUtils,
    private readonly periods: PeriodSqlUtils,
  ) {
    super();
  }

  async page(viewer: OwnerRef, filter: RunFilter): Promise<PageSlice<Unnamed<RunView>>> {
    const args = this.pages.args(filter);
    const rows = await this.prisma.run.findMany({
      where: { AND: [{ tenantId: viewer.tenantId }, this.whereOf(viewer, filter)] },
      select: runViewSelect,
      orderBy: [{ queuedAt: 'desc' }, { id: 'desc' }],
      take: args.take,
      cursor: args.cursor,
      skip: args.skip,
    });
    const page = this.pages.pageOf(rows, filter);
    return { rows: page.rows.map((row) => this.mapper.toView(row)), next: page.next };
  }

  async pageTriages(
    { tenantId }: TenantRef,
    query: PageQuery,
  ): Promise<PageSlice<Unnamed<TriageRunView>>> {
    const args = this.pages.args(query);
    const rows = await this.prisma.run.findMany({
      where: { AND: [{ tenantId }, SHOWN_TRIAGE] },
      select: triageRunSelect,
      orderBy: [{ queuedAt: 'desc' }, { id: 'desc' }],
      take: args.take,
      cursor: args.cursor,
      skip: args.skip,
    });
    const page = this.pages.pageOf(rows, query);
    return { rows: page.rows.map((row) => this.mapper.toTriage(row)), next: page.next };
  }

  // One transaction: the row marked removed — its log too (D119) — only when it is a shown triage that
  // ended, then its log, through the log's repository.
  async removeTriage({ tenantId, memberId }: OwnerRef, id: string, at: Date): Promise<number> {
    return this.transactions.run(async () => {
      const { count } = await this.transactions.client().run.updateMany({
        where: {
          AND: [
            { id, tenantId, memberId, status: { in: Array.from(FINISHED_RUN_STATUSES) } },
            SHOWN_TRIAGE,
          ],
        },
        data: { removedAt: at, logRemovedAt: at },
      });
      await this.runLogs.removeOfRemoved(tenantId, id);
      return count;
    });
  }

  async findTriageStatus({ tenantId }: TenantRef, id: string): Promise<RunStatusOf | null> {
    const row = await this.prisma.run.findFirst({
      where: { AND: [{ id, tenantId }, SHOWN_TRIAGE] },
      select: runStatusOfSelect,
    });
    return row && this.lifecycle.toStatusOf(row);
  }

  async findDetail(
    { tenantId }: TenantRef,
    id: string,
    stop: SessionStopView | null,
  ): Promise<Unnamed<RunDetailView> | null> {
    // The destinations of a run of the organization only, read beside the run (D133).
    const [row, hosts] = await Promise.all([
      this.prisma.run.findUnique({ where: { id, tenantId }, select: runViewSelect }),
      this.prisma.runHost.findMany({
        where: { runId: id, run: { tenantId } },
        select: runHostSelect,
        orderBy: runHostOrder,
      }),
    ]);
    return row && this.mapper.toDetail(row, hosts, stop);
  }

  async logs(
    { tenantId }: TenantRef,
    { runId, afterSeq, limit }: LogsFilter,
  ): Promise<RunLogView[]> {
    const rows = await this.prisma.runLog.findMany({
      where: { runId, run: { tenantId }, seq: { gt: afterSeq } },
      select: runLogSelect,
      orderBy: { seq: 'asc' },
      take: Math.min(limit, MAX_LOG_LINES),
    });
    return rows.map((row) => this.mapper.toLog(row));
  }

  async costTotals(
    { tenantId }: TenantRef,
    { startOfToday, weekAgo, monthAgo }: CostWindows,
  ): Promise<CostTotals> {
    // The sessions that ran and finished in a window: one cancelled before it started never ran, cost
    // nothing and is no session of the day's count.
    const since = (from: Date) =>
      this.prisma.run.aggregate({
        where: { tenantId, finishedAt: { gte: from }, startedAt: { not: null } },
        _sum: { costUsd: true },
        _count: true,
      });
    const [today, week, month, total, weekByActor] = await Promise.all([
      since(startOfToday),
      since(weekAgo),
      since(monthAgo),
      this.prisma.run.aggregate({ where: { tenantId }, _sum: { costUsd: true } }),
      this.prisma.run.groupBy({
        by: ['actorId'],
        where: { tenantId, finishedAt: { gte: weekAgo } },
        _sum: { costUsd: true },
      }),
    ]);
    const actors = await this.prisma.actor.findMany({
      where: { id: { in: weekByActor.map((group) => group.actorId) } },
      select: { id: true, type: true },
    });
    return this.mapper.toCostTotals({
      today: { costUsd: today._sum.costUsd, runs: today._count },
      last7Days: week._sum.costUsd,
      last30Days: month._sum.costUsd,
      total: total._sum.costUsd,
      last7DaysByActor: weekByActor.flatMap((group) =>
        actors
          .filter((actor) => actor.id === group.actorId)
          .map((actor) => ({ type: actor.type, costUsd: group._sum.costUsd })),
      ),
    });
  }

  async costSinceOfMembers({ tenantId }: TenantRef, since: Date): Promise<MemberFigure[]> {
    const groups = await this.prisma.run.groupBy({
      by: ['memberId'],
      where: { tenantId, finishedAt: { gte: since } },
      _sum: { costUsd: true },
    });
    return groups.map((group) => ({ memberId: group.memberId, value: group._sum.costUsd ?? 0 }));
  }

  // Each session that ran counted in every stay of its member that holds its end: a member in two
  // teams is in both groups, one between two stays in none; one cancelled before it started never ran,
  // as costTotals counts it. The grouping sets answer the buckets and the periods' totals in one
  // statement; runs (tenant_id, finished_at) reads the window.
  async spendWithin(
    { tenantId }: TenantRef,
    { window, stays, interruptedEndings }: SpendQuery,
  ): Promise<SpendRow[]> {
    const finishedAt = Prisma.sql`r.finished_at`;
    const rows: unknown = await this.prisma.$queryRaw`
      SELECT keyed.group_key AS "group", keyed.period, keyed.bucket, keyed.agent,
        coalesce(sum(keyed.cost_usd), 0)::float8 AS cost_usd,
        count(*)::int AS sessions,
        (count(*) FILTER (WHERE keyed.interrupted))::int AS interrupted
      FROM (
        SELECT stay.group_key,
          ${this.periods.periodOf(finishedAt, window)} AS period,
          ${this.periods.bucketOf(finishedAt, window)} AS bucket,
          a.type::text AS agent,
          r.cost_usd,
          coalesce(r.error = ANY(${Array.from(interruptedEndings)}::text[]), false) AS interrupted
        FROM runs r
        JOIN actors a ON a.id = r.actor_id
        JOIN ${this.periods.stays(stays)} ON ${this.periods.inStay(Prisma.sql`r.member_id`, finishedAt)}
        WHERE r.tenant_id = ${tenantId}
          AND r.finished_at IS NOT NULL
          AND r.started_at IS NOT NULL
          AND ${this.periods.within(finishedAt, window)}
      ) AS keyed
      GROUP BY GROUPING SETS (
        (keyed.group_key, keyed.period, keyed.bucket, keyed.agent),
        (keyed.group_key, keyed.period, keyed.agent)
      )`;
    return spendRowsSchema.parse(rows).map((row) => this.mapper.toSpendRow(row));
  }

  // A session of its own plan, of a planned ticket of it, of a planned ticket of Plans, or following
  // up its key: each link held by an index of runs (plan_id, plan_ticket_id, review_ticket_id).
  async ofBuilderTickets(
    { tenantId }: TenantRef,
    { planIds, planTicketIds, keys }: BuilderTicketRunRefs,
  ): Promise<TicketRunFact[]> {
    const rows = await this.prisma.run.findMany({
      where: {
        tenantId,
        OR: [
          { planId: { in: planIds } },
          { planTicket: { planId: { in: planIds } } },
          { planTicketId: { in: planTicketIds } },
          { followUpTicket: { tenantId, key: { in: keys } } },
        ],
      },
      select: ticketRunFactSelect,
    });
    return rows.map((row) => this.mapper.toTicketRunFact(row));
  }

  async activeOfBuilderTickets(
    { tenantId }: TenantRef,
    { planIds, planTicketIds, keys }: BuilderTicketRunRefs,
  ): Promise<ActiveTicketRun[]> {
    const rows = await this.prisma.run.findMany({
      where: {
        tenantId,
        status: ACTIVE,
        OR: [
          { planId: { in: planIds } },
          { planTicket: { planId: { in: planIds } } },
          { planTicketId: { in: planTicketIds } },
          { followUpTicket: { tenantId, key: { in: keys } } },
        ],
      },
      select: activeTicketRunSelect,
      orderBy: [{ queuedAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => this.mapper.toActiveTicketRun(row));
  }

  async spansOf({ tenantId }: TenantRef, runIds: readonly string[]): Promise<RunSpan[]> {
    const rows = await this.prisma.run.findMany({
      where: { tenantId, id: { in: Array.from(runIds) } },
      select: runSpanSelect,
    });
    return rows.map((row) => this.mapper.toRunSpan(row));
  }

  async waitingReasons({ tenantId, memberId }: OwnerRef): Promise<WaitingReason[]> {
    const rows = await this.prisma.run.findMany({
      where: { tenantId, memberId, status: 'queued', blockedReason: { not: null } },
      select: waitingReasonSelect,
    });
    return rows.map((row) => this.mapper.toWaitingReason(row));
  }

  async lastSucceededStart(actorId: string, projectId: string): Promise<Date | null> {
    const row = await this.prisma.run.findFirst({
      where: { actorId, projectId, status: 'succeeded', startedAt: { not: null } },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    });
    return row?.startedAt ?? null;
  }

  private whereOf(viewer: OwnerRef, filter: RunFilter): Prisma.RunWhereInput {
    return {
      memberId: filter.mine ? viewer.memberId : undefined,
      actor: filter.actorType ? { type: filter.actorType } : undefined,
      slot: filter.slot,
      projectId: filter.projectId,
      status: filter.status,
      AND: [
        this.optional.fieldsWhen(Boolean(filter.planId), {
          OR: [{ planId: filter.planId }, { planTicket: { planId: filter.planId } }],
        }),
        this.optional.fieldsWhen(Boolean(filter.ticketKey), {
          OR: [
            { planTicket: { ticketKey: filter.ticketKey } },
            { followUpTicket: { key: filter.ticketKey } },
            { tickets: { some: { ticket: { key: filter.ticketKey } } } },
          ],
        }),
      ],
    };
  }
}

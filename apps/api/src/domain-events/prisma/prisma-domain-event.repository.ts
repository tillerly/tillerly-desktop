import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainEventMapper, domainEventSelect } from '../domain-event.mapper';
import { DomainEventRepository } from '../domain-event.repository';
import type { PendingDomainEvent, RunWaitAt, TicketMergeAt } from '../domain-events.interface';
import { runWaitRowsSchema, ticketMergeRowsSchema } from '../domain-events.validators';
import { Prisma } from '../../generated/prisma/client';
import { PeriodSqlUtils } from '../../prisma/utils/period-sql.utils';
import type { PeriodWindow } from '../../common/common.interface';
import type { RunBlockedCode } from '../../runs/runs.types';
import type { TenantRef } from '../../tenancy/tenancy.interface';
import type { DomainEventName } from '../domain-events.types';

// The outbox in PostgreSQL, `domain_events`: the pending events after a cursor, oldest first; every
// event of a subject in its organization; a ticket's timeline, only the names asked, filtered in
// the query so that the others take none of its limit; the merges, the runs' waits and the first
// event of a name for the outcomes; and the events marked handled.
//
// The outcomes' reads are held by the index `(tenant_id, name, created_at)`, each fact placed in
// its period and bucket in the viewer's time zone by `PeriodSqlUtils`.
@Injectable()
export class PrismaDomainEventRepository extends DomainEventRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: DomainEventMapper,
    private readonly periods: PeriodSqlUtils,
  ) {
    super();
  }

  async pending(after: number, limit: number): Promise<PendingDomainEvent[]> {
    const rows = await this.prisma.domainEvent.findMany({
      where: { handledAt: null, id: { gt: after } },
      orderBy: { id: 'asc' },
      take: limit,
      select: domainEventSelect,
    });
    return rows.map((row) => this.mapper.toPending(row));
  }

  async bySubject(
    { tenantId }: TenantRef,
    subjectKey: string,
    limit: number,
  ): Promise<PendingDomainEvent[]> {
    const rows = await this.prisma.domainEvent.findMany({
      where: { tenantId, subjectKey },
      orderBy: { id: 'desc' },
      take: limit,
      select: domainEventSelect,
    });
    return rows.map((row) => this.mapper.toPending(row));
  }

  async timeline(
    { tenantId }: TenantRef,
    subjectKey: string,
    names: readonly DomainEventName[],
    limit: number,
  ): Promise<PendingDomainEvent[]> {
    const rows = await this.prisma.domainEvent.findMany({
      where: { tenantId, subjectKey, name: { in: Array.from(names) } },
      orderBy: { id: 'desc' },
      take: limit,
      select: domainEventSelect,
    });
    return rows.map((row) => this.mapper.toPending(row));
  }

  // A row's payload is the event whole ({ name, payload }, DomainEventMapper.toData): its fields are
  // under payload->'payload'.
  async ticketMergesWithin(
    { tenantId }: TenantRef,
    window: PeriodWindow,
  ): Promise<TicketMergeAt[]> {
    const at = Prisma.sql`e.created_at`;
    const rows: unknown = await this.prisma.$queryRaw`
      SELECT e.payload->'payload'->>'ticketId' AS ticket_id, e.created_at AS at,
        ${this.periods.periodOf(at, window)} AS period,
        ${this.periods.bucketOf(at, window)} AS bucket
      FROM domain_events e
      WHERE e.tenant_id = ${tenantId}
        AND e.name = 'TicketStatusChanged'
        AND e.payload->'payload'->>'status' = 'merged'
        AND ${this.periods.within(at, window)}`;
    return ticketMergeRowsSchema.parse(rows).map((row) => this.mapper.toTicketMerge(row));
  }

  // The RunBlocked alone, from the window's first day on, each run's read once in its order: a wait
  // begins at a block of the code whose run's block before it was not one, in the window; the run's
  // next block of another code, even after the window, is where it ended if it came. Its start and
  // end are the runs' (Outcomes reads them): the outbox's RunStarted and RunFinished are not read,
  // there being one of each per session.
  async waitsWithin(
    { tenantId }: TenantRef,
    window: PeriodWindow,
    code: RunBlockedCode,
  ): Promise<RunWaitAt[]> {
    const at = Prisma.sql`marked.at`;
    const rows: unknown = await this.prisma.$queryRaw`
      WITH blocks AS (
        SELECT e.payload->'payload'->>'runId' AS run_id, e.created_at AS at,
          (e.payload->'payload'->>'code' = ${code}) AS waiting
        FROM domain_events e
        WHERE e.tenant_id = ${tenantId}
          AND e.name = 'RunBlocked'
          AND e.created_at >= ${this.periods.dayStart(window.previousFrom, window)}
      ), marked AS (
        SELECT run_id, at, waiting,
          lag(waiting) OVER run_order AS was_waiting,
          min(at) FILTER (WHERE NOT waiting)
            OVER (run_order ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING) AS other_at
        FROM blocks
        WINDOW run_order AS (PARTITION BY run_id ORDER BY at)
      )
      SELECT marked.run_id, marked.at, marked.other_at,
        ${this.periods.periodOf(at, window)} AS period,
        ${this.periods.bucketOf(at, window)} AS bucket
      FROM marked
      WHERE marked.waiting AND NOT coalesce(marked.was_waiting, false)
        AND marked.at < ${this.periods.dayStart(window.to, window)}`;
    return runWaitRowsSchema.parse(rows).map((row) => this.mapper.toRunWait(row));
  }

  async firstNamed({ tenantId }: TenantRef, name: DomainEventName): Promise<Date | null> {
    const row = await this.prisma.domainEvent.findFirst({
      where: { tenantId, name },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    });
    return row?.createdAt ?? null;
  }

  async markHandled(ids: number[], at: Date): Promise<void> {
    await this.prisma.domainEvent.updateMany({
      where: { id: { in: ids }, handledAt: null },
      data: { handledAt: at },
    });
  }
}

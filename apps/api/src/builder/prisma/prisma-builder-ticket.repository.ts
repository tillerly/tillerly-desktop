import { PeriodSqlUtils } from '../../prisma/utils/period-sql.utils';
import type { PeriodWindow } from '../../common/common.interface';
import { mergedTicketRowsSchema } from '../builder.validators';
import { Injectable } from '@nestjs/common';
import { PrismaDomainEventWriter } from '../../domain-events/prisma/prisma-domain-event.writer';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { Prisma } from '../../generated/prisma/client';
import {
  BuilderTicketMapper,
  builderTicketMoveSelect,
  builderTicketRefSelect,
  builderTicketSelect,
} from '../builder-ticket.mapper';
import { BuilderTicketRepository } from '../builder-ticket.repository';
import { CANCELLABLE_STATUSES } from '../builder.constants';
import type {
  BuilderReassignment,
  BuilderReactionInput,
  BuilderTicketRecord,
  BuilderTicketRef,
  MergedBuilderTicket,
  NewBuilderTicket,
} from '../builder.interface';
import type { BuilderTicketStatus } from '../builder.types';
import { BuilderFlowUtils } from '../utils/builder-flow.utils';
import type { MemberFigure, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';

// The Prisma implementation of `BuilderTicketRepository`: the Builder tickets and their Steps
// read, created, moved by a reaction (by their owner only for QA Done), deleted, or deleted while
// cancellable (Cancel); a plan's open tickets and their move with their `OwnerChanged`; a member's
// active ones; and the organization's merged within a window of days, for Outcomes (D149).
//
// `mergedWithin` is one `$queryRaw` over `builder_steps` and `builder_tickets`, each ticket placed
// in its period and bucket in the viewer's time zone by `PeriodSqlUtils`, read by
// `mergedTicketRowsSchema` and `BuilderTicketMapper.toMerged`.
@Injectable()
export class PrismaBuilderTicketRepository extends BuilderTicketRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: BuilderTicketMapper,
    private readonly flow: BuilderFlowUtils,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
    private readonly outbox: PrismaDomainEventWriter,
    private readonly periods: PeriodSqlUtils,
  ) {
    super();
  }

  async list(
    { tenantId }: TenantRef,
    status: BuilderTicketStatus | undefined,
  ): Promise<BuilderTicketRecord[]> {
    const rows = await this.prisma.builderTicket.findMany({
      where: { tenantId, status },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: builderTicketSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async findById({ tenantId }: TenantRef, id: string): Promise<BuilderTicketRecord | null> {
    const row = await this.prisma.builderTicket.findUnique({
      where: { id, tenantId },
      select: builderTicketSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async refsOf({ tenantId }: TenantRef, keys: readonly string[]): Promise<BuilderTicketRef[]> {
    const rows = await this.prisma.builderTicket.findMany({
      where: { tenantId, key: { in: [...keys] } },
      select: builderTicketRefSelect,
    });
    return rows.map((row) => this.mapper.toRef(row));
  }

  async findByKey({ tenantId }: TenantRef, key: string): Promise<BuilderTicketRecord | null> {
    const row = await this.prisma.builderTicket.findUnique({
      where: { tenantId_key: { tenantId, key } },
      select: builderTicketSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async findByPlanId({ tenantId }: TenantRef, planId: string): Promise<BuilderTicketRecord | null> {
    const row = await this.prisma.builderTicket.findUnique({
      where: { planId, tenantId },
      select: builderTicketSelect,
    });
    return row && this.mapper.toRecord(row);
  }

  async create(ticket: NewBuilderTicket): Promise<string | null> {
    return this.prisma.builderTicket
      .create({ data: this.mapper.toCreateData(ticket), select: { id: true } })
      .then((row) => row.id)
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  async bindPlan(id: string, planId: string): Promise<void> {
    await this.prisma.builderTicket.update({ where: { id }, data: { planId } });
  }

  async apply({ ticket, reaction, at }: BuilderReactionInput): Promise<void> {
    await this.transactions.run(async () => {
      const tx = this.transactions.client();
      for (const change of reaction.changes) {
        await tx.builderTicketStep.update({
          where: { builderTicketId_step: { builderTicketId: ticket.id, step: change.step } },
          data: this.mapper.toStepData(this.flow.stepOf(ticket, change.step), change, at),
        });
      }
      await tx.builderTicket.update({
        where: { id: ticket.id, tenantId: ticket.tenantId },
        data: this.mapper.toTicketData(reaction, at),
      });
    });
  }

  async applyOwn(
    { tenantId, memberId }: OwnerRef,
    { ticket, reaction, at }: BuilderReactionInput,
  ): Promise<number> {
    return this.transactions.run(async () => {
      const db = this.transactions.client();
      const { count } = await db.builderTicket.updateMany({
        where: { id: ticket.id, tenantId, ownerId: memberId },
        data: this.mapper.toTicketData(reaction, at),
      });
      // Its Steps move only with the ticket: none when it is no longer the owner's, held by each write.
      for (const change of reaction.changes) {
        await db.builderTicketStep.updateMany({
          where: {
            builderTicketId: ticket.id,
            step: change.step,
            builderTicket: { tenantId, ownerId: memberId },
          },
          data: this.mapper.toStepData(this.flow.stepOf(ticket, change.step), change, at),
        });
      }
      return count;
    });
  }

  async delete({ tenantId }: TenantRef, id: string): Promise<number> {
    const { count } = await this.prisma.builderTicket.deleteMany({ where: { id, tenantId } });
    return count;
  }

  async openOfPlan(owner: OwnerRef, planId: string): Promise<BuilderTicketRecord[]> {
    const rows = await this.transactions.client().builderTicket.findMany({
      where: this.openOfPlanWhere(owner, planId),
      select: builderTicketSelect,
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async activeOf({ tenantId, memberId }: OwnerRef): Promise<BuilderTicketRecord[]> {
    const rows = await this.transactions.client().builderTicket.findMany({
      where: { tenantId, ownerId: memberId, status: 'active' },
      select: builderTicketSelect,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.mapper.toRecord(row));
  }

  async countActiveOfMembers({ tenantId }: TenantRef): Promise<MemberFigure[]> {
    const groups = await this.prisma.builderTicket.groupBy({
      by: ['ownerId'],
      where: { tenantId, status: 'active' },
      _count: true,
    });
    return groups.map((group) => ({ memberId: group.ownerId, value: group._count }));
  }

  // Each ticket whose merge Step was done in the window, by the Step's end; the period and bucket in
  // the viewer's time zone are PostgreSQL's.
  async mergedWithin(
    { tenantId }: TenantRef,
    window: PeriodWindow,
  ): Promise<MergedBuilderTicket[]> {
    const mergedAt = Prisma.sql`s.finished_at`;
    const rows: unknown = await this.prisma.$queryRaw`
      SELECT bt.key, bt.owner_id, bt.plan_id, bt.plan_ticket_id, bt.created_at AS started_at,
        s.finished_at AS merged_at,
        ${this.periods.periodOf(mergedAt, window)} AS period,
        ${this.periods.bucketOf(mergedAt, window)} AS bucket
      FROM builder_steps s
      JOIN builder_tickets bt ON bt.id = s.builder_ticket_id
      WHERE bt.tenant_id = ${tenantId}
        AND s.step = 'merge'
        AND s.state = 'done'
        AND s.finished_at IS NOT NULL
        AND ${this.periods.within(mergedAt, window)}`;
    return mergedTicketRowsSchema.parse(rows).map((row) => this.mapper.toMerged(row));
  }

  async reassign(reassignment: BuilderReassignment): Promise<void> {
    const { planId, from, to, projectIds } = reassignment;
    await this.outbox.transaction(async (tx) => {
      // What moves, for its OwnerChanged; each write holds it, still open and the old owner's.
      const moving = await tx.builderTicket.findMany({
        where: this.openOfPlanWhere(from, planId),
        select: builderTicketMoveSelect,
      });
      for (const [projectId, movedTo] of projectIds) {
        await tx.builderTicket.updateMany({
          where: { ...this.openOfPlanWhere(from, planId), projectId },
          data: { ownerId: to.memberId, projectId: movedTo },
        });
      }
      return {
        value: undefined,
        events: moving.map((ticket) => this.mapper.toOwnerChanged(ticket, reassignment)),
      };
    });
  }

  async deleteCancellable({ tenantId, memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.builderTicket.deleteMany({
      where: { id, tenantId, ownerId: memberId, status: { in: [...CANCELLABLE_STATUSES] } },
    });
    return count;
  }

  // Its own plan's (started) or its plan ticket's plan's (planned), still the owner's and open: a
  // declined one is cancelled by whoever owns its plan, as its withdrawal and its plan's discard are
  // theirs.
  private openOfPlanWhere(
    { tenantId, memberId }: OwnerRef,
    planId: string,
  ): Prisma.BuilderTicketWhereInput {
    return {
      tenantId,
      ownerId: memberId,
      status: { in: [...CANCELLABLE_STATUSES] },
      OR: [{ planId }, { planTicket: { planId } }],
    };
  }
}

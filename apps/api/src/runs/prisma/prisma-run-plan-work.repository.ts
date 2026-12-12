import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import {
  planActiveRunSelect,
  plannerTurnSelect,
  planWorkRunSelect,
  RunPlanWorkMapper,
  startedForSelect,
  ticketRunSelect,
} from '../run-plan-work.mapper';
import { RunPlanWorkRepository } from '../run-plan-work.repository';
import type {
  HeldTicketKinds,
  PlannerTurn,
  PlanRunFacts,
  PlanTicketsRef,
  PlanWork,
  PlanWorkRun,
  StartedForTicket,
  TicketRunRef,
} from '../runs.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { ACTIVE } from './prisma-run.queries';

// The Prisma implementation of `RunPlanWorkRepository`: the runs as Planning's work reads them —
// the facts of a list of plans in three statements whatever its length (`planRunFactsOf`), a plan's
// tickets' sessions, a member's active sessions — and the runtime's reads and write of Planning's
// tables: a planner turn's conversation, the kinds a held ticket was planned as, the messages a turn
// answers.
@Injectable()
export class PrismaRunPlanWorkRepository extends RunPlanWorkRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: RunPlanWorkMapper,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async plannerTurn(planId: string): Promise<PlannerTurn | null> {
    const row = await this.prisma.plan.findUnique({
      where: { id: planId },
      select: plannerTurnSelect,
    });
    return row && this.mapper.toPlannerTurn(row);
  }

  async heldTicketKinds({ tenantId }: TenantRef, key: string): Promise<HeldTicketKinds> {
    const planned = await this.prisma.planTicket.findFirst({
      where: { ticketKey: key, plan: { tenantId } },
      select: { type: true },
    });
    return { plannedType: planned?.type ?? null };
  }

  async bindPlanMessages(runId: string, messageIds: readonly string[]): Promise<void> {
    await this.prisma.planMessage.updateMany({
      where: { id: { in: [...messageIds] } },
      data: { runId },
    });
  }

  async startedFor(id: string): Promise<StartedForTicket | null> {
    const row = await this.prisma.run.findUnique({ where: { id }, select: startedForSelect });
    return row && this.mapper.toStartedFor(row);
  }

  async planRunFactsOf(plans: readonly PlanTicketsRef[]): Promise<PlanRunFacts[]> {
    const planId = { in: plans.map((plan) => plan.planId) };
    const [active, planning, implementation] = await Promise.all([
      this.prisma.run.findMany({
        where: { planId, status: ACTIVE },
        select: planActiveRunSelect,
        orderBy: [{ status: 'desc' }, { queuedAt: 'asc' }],
      }),
      this.prisma.run.groupBy({ by: ['planId'], where: { planId }, _sum: { costUsd: true } }),
      this.prisma.run.groupBy({
        by: ['planTicketId'],
        where: { planTicketId: { in: plans.flatMap((plan) => plan.planTicketIds) } },
        _sum: { costUsd: true },
      }),
    ]);
    return this.mapper.toPlanRunFactsOf(plans, { active, planning, implementation });
  }

  async runsOfPlanTickets(planTicketIds: readonly string[]): Promise<TicketRunRef[]> {
    const rows = await this.prisma.run.findMany({
      where: { planTicketId: { in: [...planTicketIds] } },
      select: ticketRunSelect,
      orderBy: { queuedAt: 'desc' },
    });
    return rows.map((row) => this.mapper.toTicketRun(row));
  }

  async hasActivePlannerTurn(planId: string): Promise<boolean> {
    return (
      (await this.prisma.run.findFirst({
        where: { planId, actor: { type: 'planner' }, status: ACTIVE },
        select: { id: true },
      })) !== null
    );
  }

  async activeOfPlanWork(
    { tenantId, memberId }: OwnerRef,
    { planId, ticketKeys }: PlanWork,
  ): Promise<PlanWorkRun[]> {
    // The resolvers' tickets of its keys in the organization (D61).
    const ticket = { tenantId, key: { in: [...ticketKeys] } };
    const rows = await this.transactions.client().run.findMany({
      where: {
        tenantId,
        memberId,
        status: ACTIVE,
        OR: [
          { planId },
          { planTicket: { planId } },
          { followUpTicket: ticket },
          { tickets: { some: { ticket } } },
        ],
      },
      select: planWorkRunSelect,
    });
    return rows.map((row) => this.mapper.toPlanWorkRun(row));
  }

  async activeOf({ tenantId, memberId }: OwnerRef): Promise<PlanWorkRun[]> {
    const rows = await this.transactions.client().run.findMany({
      where: { tenantId, memberId, status: ACTIVE },
      select: planWorkRunSelect,
      orderBy: { queuedAt: 'desc' },
    });
    return rows.map((row) => this.mapper.toPlanWorkRun(row));
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaDomainEventWriter } from '../../../domain-events/prisma/prisma-domain-event.writer';
import { PrismaService } from '../../../prisma/prisma.service';
import type { OwnerRef, TenantRef } from '../../../tenancy/tenancy.interface';
import {
  PlanMapper,
  planEventSelect,
  plannedTicketSelect,
  planOfTenantSelect,
} from '../../plan.mapper';
import type { PlannedTicketRef, PlanOfTenant } from '../../plans.interface';
import { heldPlanWhere } from '../../prisma/prisma-plan.queries';
import { HeldPlanUtils } from '../../prisma/utils/held-plan.utils';
import type { ImplementationRequest } from '../implementation.interface';
import { PlanImplementationRepository } from '../plan-implementation.repository';

// The Prisma implementation of `PlanImplementationRepository`: a plan's implementation requested
// (held, with `ImplementationRequested` in the outbox's transaction), the organizations and plans
// implementing, a planned ticket's implementation withdrawn and restored (held) and a withdraw
// undone at its own instant, and the planned tickets the Builder reads, through
// `PlanQueriesService`.
@Injectable()
export class PrismaPlanImplementationRepository extends PlanImplementationRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PlanMapper,
    private readonly outbox: PrismaDomainEventWriter,
    private readonly holds: HeldPlanUtils,
  ) {
    super();
  }

  async requestImplementation(owner: OwnerRef, planId: string, at: Date): Promise<number> {
    const write = this.outbox.transaction(async (tx) => {
      const plan = await tx.plan.update({
        where: heldPlanWhere(owner, planId),
        data: { implementationRequestedAt: at },
        select: planEventSelect,
      });
      return {
        value: undefined,
        events: [this.mapper.toPlanEvent('ImplementationRequested', plan)],
      };
    });
    return this.holds.held(write);
  }

  async tenantsImplementing(): Promise<TenantRef[]> {
    const groups = await this.prisma.plan.groupBy({
      by: ['tenantId'],
      where: { implementationRequestedAt: { not: null } },
    });
    return groups.map((group) => this.mapper.toTenant(group));
  }

  async implementationRequested({ tenantId }: TenantRef): Promise<PlanOfTenant[]> {
    const rows = await this.prisma.plan.findMany({
      where: { tenantId, implementationRequestedAt: { not: null } },
      select: planOfTenantSelect,
    });
    return rows.map((row) => this.mapper.toPlanOfTenant(row));
  }

  async withdrawImplementation(
    owner: OwnerRef,
    planId: string,
    ticketId: string,
    at: Date,
  ): Promise<number> {
    const { count } = await this.prisma.planTicket.updateMany({
      where: { id: ticketId, planId, plan: heldPlanWhere(owner, planId) },
      data: { implementationWithdrawnAt: at },
    });
    return count;
  }

  async restoreImplementation(owner: OwnerRef, planId: string, ticketId: string): Promise<number> {
    const { count } = await this.prisma.planTicket.updateMany({
      where: { id: ticketId, planId, plan: heldPlanWhere(owner, planId) },
      data: { implementationWithdrawnAt: null },
    });
    return count;
  }

  async undoWithdraw(
    { tenantId }: TenantRef,
    { planId, ticketId }: ImplementationRequest,
    at: Date,
  ): Promise<void> {
    await this.prisma.planTicket.updateMany({
      where: { id: ticketId, planId, plan: { tenantId }, implementationWithdrawnAt: at },
      data: { implementationWithdrawnAt: null },
    });
  }

  async publishedPlannedTickets(
    { tenantId }: TenantRef,
    planId: string,
  ): Promise<PlannedTicketRef[]> {
    const rows = await this.prisma.planTicket.findMany({
      where: { planId, plan: { tenantId }, origin: 'planned', ticketKey: { not: null } },
      select: plannedTicketSelect,
      orderBy: { position: 'asc' },
    });
    return rows.map((row) => this.mapper.toPlannedTicket(row));
  }

  async plannedTickets(
    { tenantId }: TenantRef,
    ticketKeys: readonly string[],
  ): Promise<PlannedTicketRef[]> {
    const rows = await this.prisma.planTicket.findMany({
      where: { plan: { tenantId }, ticketKey: { in: [...ticketKeys] } },
      select: plannedTicketSelect,
    });
    return rows.map((row) => this.mapper.toPlannedTicket(row));
  }
}

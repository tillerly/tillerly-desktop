import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { PlanImplementationService } from '../plans/implementation/plan-implementation.service';
import type { PlannedTicketRef } from '../plans/plans.interface';
import { PlanQueriesService } from '../plans/plan-queries.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { BuilderTicketRepository } from './builder-ticket.repository';
import { BuilderTicketNotFound } from './builder.errors';
import type { PlannedEntryFacts } from './builder.interface';
import { BuilderFlowUtils } from './utils/builder-flow.utils';
import { PlannedEntryUtils } from './utils/planned-entry.utils';
import type { TenantRef } from '../tenancy/tenancy.interface';

// The tickets of a plan of Plans in the Builder (D80): once its implementation is requested, each
// published ticket the planner planned is a Builder ticket of its plan's owner, plan and publish done,
// its other Steps as its resolvers' ticket stands — moved from then on by the same facts as any. One
// published or started later enters when its session is queued. When the service starts, the plans
// already implementing put theirs in, once. A ticket already in the Builder is left as it is (its
// unique key), one whose Builder ticket was cancelled stays out until Start again, and one whose
// resolvers' ticket is closed has nothing left to follow.
@Injectable()
export class PlannedTicketsService implements OnApplicationBootstrap {
  private readonly logger = new Logger('PlannedTicketsService');

  constructor(
    private readonly tickets: BuilderTicketRepository,
    private readonly plans: PlanQueriesService,
    private readonly implementation: PlanImplementationService,
    private readonly deliveryTickets: TicketQueriesService,
    private readonly flow: BuilderFlowUtils,
    private readonly entry: PlannedEntryUtils,
    private readonly errors: ErrorUtils,
  ) {}

  // Not awaited: the service starts while the plans already implementing are put in. Reading them
  // failing is logged, never a rejection nobody handles, which would stop the process.
  onApplicationBootstrap(): void {
    void this.enterImplementing().catch((error: unknown) =>
      this.logger.error(`Plans implementing not read: ${this.errors.messageOf(error)}`),
    );
  }

  // Implement on a plan: its published tickets.
  async enterPlan(tenant: TenantRef, planId: string): Promise<void> {
    for (const planned of await this.plans.publishedPlannedTickets(tenant, planId)) {
      await this.enter(tenant, planned);
    }
  }

  // A session queued on a ticket of a plan: the ticket, when the planner planned it.
  async enterKey(tenant: TenantRef, key: string): Promise<void> {
    const refs = await this.plans.plannedTickets(tenant, [key]);
    for (const planned of refs.filter((ref) => ref.origin === 'planned')) {
      await this.enter(tenant, planned);
    }
  }

  // One plan that fails is logged, and the next is still put in.
  private async enterImplementing(): Promise<void> {
    for (const { planId, ...tenant } of await this.implementation.implementing()) {
      await this.enterPlan(tenant, planId).catch((error: unknown) =>
        this.logger.error(`Plan ${planId}: ${this.errors.messageOf(error)}`),
      );
    }
  }

  // Its Steps start from where its resolvers' ticket is: a ticket a session already pushed enters
  // with its pull request awaited.
  private async enter(tenant: TenantRef, planned: PlannedTicketRef): Promise<void> {
    const owner = { tenantId: tenant.tenantId, memberId: planned.planOwnerId };
    const delivered = await this.deliveryTickets.findByKey(tenant, {
      projectId: planned.projectId,
      key: planned.ticketKey,
    });
    const facts = { withdrawn: planned.withdrawn, deliveryStatus: delivered?.status ?? null };
    for (const entering of [planned].filter(() => this.entry.enters(facts))) {
      const id = await this.tickets.create({
        owner,
        key: entering.ticketKey,
        summary: entering.title,
        projectId: entering.projectId,
        origin: 'planned',
        planTicketId: entering.id,
      });
      await this.catchUp(tenant, id, facts.deliveryStatus);
    }
  }

  // A ticket created now (null: it was in the Builder already, and is left as it is).
  private async catchUp(
    tenant: TenantRef,
    id: string | null,
    status: PlannedEntryFacts['deliveryStatus'],
  ): Promise<void> {
    for (const created of [id].flatMap((one) => (one ? [one] : []))) {
      const ticket = assertFound(
        await this.tickets.findById(tenant, created),
        () => new BuilderTicketNotFound(created),
      );
      await this.tickets.apply({
        ticket,
        reaction: this.flow.onEntered(ticket, status),
        at: new Date(),
      });
    }
  }
}

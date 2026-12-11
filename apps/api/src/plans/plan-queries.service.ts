import { Injectable } from '@nestjs/common';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { PlanImplementationRepository } from './implementation/plan-implementation.repository';
import { PlanRepository } from './plan.repository';
import type { PlannedTicketRef, PlanReassignment, PlanRecord } from './plans.interface';

// What the other modules read and move of Planning: a Reassign the plan it moves, the Builder the
// planned tickets it puts in its flow. A module never reads another's repository, so the reads are
// gathered here and the services of Planning keep its use cases.
@Injectable()
export class PlanQueriesService {
  constructor(
    private readonly plans: PlanRepository,
    private readonly implementation: PlanImplementationRepository,
  ) {}

  // The plan while it is the member's (Reassign): read in the transaction open in the call, so that
  // what moves is the plan as it is then; null once another member's.
  async ofOwner(owner: OwnerRef, id: string): Promise<PlanRecord | null> {
    return this.plans.findOfOwner(owner, id);
  }

  // Moves the plan to another member (Reassign, D59), in the transaction open in the call; 0 when it
  // is no longer the old owner's.
  async reassign(reassignment: PlanReassignment): Promise<number> {
    return this.plans.reassign(reassignment);
  }

  keyChosenOnBranch(tenant: TenantRef, branch: string): Promise<string | null> {
    return this.plans.keyChosenOnBranch(tenant, branch);
  }

  async plannedTickets(
    tenant: TenantRef,
    ticketKeys: readonly string[],
  ): Promise<PlannedTicketRef[]> {
    return this.implementation.plannedTickets(tenant, ticketKeys);
  }

  // The published tickets the planner planned in a plan (not a Builder ticket's T1), for the Builder
  // to put in its flow when the plan's implementation is requested (D80).
  async publishedPlannedTickets(tenant: TenantRef, planId: string): Promise<PlannedTicketRef[]> {
    return this.implementation.publishedPlannedTickets(tenant, planId);
  }
}

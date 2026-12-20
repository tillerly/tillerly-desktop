import { Injectable } from '@nestjs/common';
import { RunPlanWorkRepository } from '../run-plan-work.repository';
import type {
  PlanRunFacts,
  PlanTicketsRef,
  PlanWork,
  PlanWorkRun,
  StartedForTicket,
  TicketRunRef,
} from '../runs.interface';
import type { MemberFigure, OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { RunViewsRepository } from './run-views.repository';
import type {
  ActiveTicketRun,
  BuilderTicketRunRefs,
  SpendQuery,
  SpendRow,
  RunSpan,
  TicketRunFact,
  WaitingReason,
} from './views.interface';

// What other modules read of the runs, gathered in one exported service: each method is the
// repository's read, so that the services that decide stay small and no other module reaches the
// runs' repositories.
@Injectable()
export class RunQueriesService {
  constructor(
    private readonly planWork: RunPlanWorkRepository,
    private readonly views: RunViewsRepository,
  ) {}

  // Each plan's active session and what its planning and its implementation cost, in the plans'
  // order (Planning).
  planRunFactsOf(plans: readonly PlanTicketsRef[]): Promise<PlanRunFacts[]> {
    return this.planWork.planRunFactsOf(plans);
  }

  // What each member's sessions cost that finished since then: Settings › Teams.
  costSinceOfMembers(tenant: TenantRef, since: Date): Promise<MemberFigure[]> {
    return this.views.costSinceOfMembers(tenant, since);
  }

  // The sessions on each planned ticket, the last queued first (Planning).
  runsOfPlanTickets(planTicketIds: readonly string[]): Promise<TicketRunRef[]> {
    return this.planWork.runsOfPlanTickets(planTicketIds);
  }

  // Read at each claim, never kept from the start: see StartedForTicket (the workflow tools).
  startedFor(runId: string): Promise<StartedForTicket | null> {
    return this.planWork.startedFor(runId);
  }

  // The member's queued and running sessions on a plan's work (Reassign). Read in the transaction
  // open in the call.
  activeOfPlanWork(owner: OwnerRef, work: PlanWork): Promise<PlanWorkRun[]> {
    return this.planWork.activeOfPlanWork(owner, work);
  }

  // Every queued and running session of the member (a deactivation; the worktrees in use). Read
  // in the transaction open in the call.
  activeOf(owner: OwnerRef): Promise<PlanWorkRun[]> {
    return this.planWork.activeOf(owner);
  }

  // Whether a planner turn of the plan is queued or running: Publish waits for it (Planning).
  hasActivePlannerTurn(planId: string): Promise<boolean> {
    return this.planWork.hasActivePlannerTurn(planId);
  }

  // The sessions that finished in the window, by group, period, bucket and agent (Outcomes, D149).
  spendWithin(tenant: TenantRef, query: SpendQuery): Promise<SpendRow[]> {
    return this.views.spendWithin(tenant, query);
  }

  // Every session of those Builder tickets, whenever it ran (Outcomes).
  ofBuilderTickets(tenant: TenantRef, refs: BuilderTicketRunRefs): Promise<TicketRunFact[]> {
    return this.views.ofBuilderTickets(tenant, refs);
  }

  // The queued and running sessions of those Builder tickets: what their Steps wait for (D219).
  activeOfBuilderTickets(
    tenant: TenantRef,
    refs: BuilderTicketRunRefs,
  ): Promise<ActiveTicketRun[]> {
    return this.views.activeOfBuilderTickets(tenant, refs);
  }

  // When those sessions started and ended (Outcomes' waits, D150).
  spansOf(tenant: TenantRef, runIds: readonly string[]): Promise<RunSpan[]> {
    return this.views.spansOf(tenant, runIds);
  }

  // The reasons the member's queued runs wait for, with their codes (the overview's alerts, D70).
  waitingReasons(owner: OwnerRef): Promise<WaitingReason[]> {
    return this.views.waitingReasons(owner);
  }
}

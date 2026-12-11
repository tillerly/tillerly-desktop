import type {
  HeldTicketKinds,
  PlannerTurn,
  PlanRunFacts,
  PlanTicketsRef,
  PlanWork,
  PlanWorkRun,
  StartedForTicket,
  TicketRunRef,
} from './runs.interface';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// The runs as Planning's work reads them, and the reads and the write of Planning's tables the
// runtime still does (each commented; "Runtime reads other contexts' tables" in runs.md): what a
// planner turn talks about, the kind a held ticket was planned as, the messages a turn answers; a
// plan's sessions and costs, its tickets' sessions, a member's active sessions.
export abstract class RunPlanWorkRepository {
  // The plan a planner turn talks about. A read of Planning's tables: see runs.md.
  abstract plannerTurn(planId: string): Promise<PlannerTurn | null>;

  // The kind a held ticket was planned as, for its branch: by its key in the organization (D61),
  // whichever project it was planned on. A read of Planning's table.
  abstract heldTicketKinds(tenant: TenantRef, key: string): Promise<HeldTicketKinds>;

  // The human messages a planner turn answers. A write of Planning's table: see runs.md.
  abstract bindPlanMessages(runId: string, messageIds: readonly string[]): Promise<void>;

  // The planned ticket a run was started for, as it is now; null for a run started for none.
  abstract startedFor(id: string): Promise<StartedForTicket | null>;

  // The facts of each plan's sessions, in the plans' order: its active session, what its planning
  // and its tickets cost. Three statements whatever the number of plans (D122).
  abstract planRunFactsOf(plans: readonly PlanTicketsRef[]): Promise<PlanRunFacts[]>;

  // The sessions on each planned ticket, the last queued first.
  abstract runsOfPlanTickets(planTicketIds: readonly string[]): Promise<TicketRunRef[]>;

  abstract hasActivePlannerTurn(planId: string): Promise<boolean>;

  // The member's queued and running sessions on a plan's work. Read in the transaction open in the
  // call.
  abstract activeOfPlanWork(owner: OwnerRef, work: PlanWork): Promise<PlanWorkRun[]>;

  // Every queued and running session of the member, the newest first: live work that keeps them
  // from being deactivated. Read in the transaction open in the call.
  abstract activeOf(owner: OwnerRef): Promise<PlanWorkRun[]>;
}

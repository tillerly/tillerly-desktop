import type { ActorType } from '../../actors/actors.types';
import type {
  PlannableRun,
  RunActor,
  RunReassignment,
  ReportedRunHash,
  RunningRun,
  RunStatusOf,
} from '../runs.interface';
import type { ActiveSessionRef, ActiveSlotQuery, OwnedRun, SlotLoad } from './queue.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { TicketRef } from '../../work/work.interface';
import type { QueuedRunView } from '../runs.types';

// What the queue reads of the runs: its slots, the queued runs with what their preparation reads, the
// runs a cancel or a Runner's hello reaches; and the one write that moves queued runs to another
// member (Reassign). Its status writes are RunLifecycleRepository's.
export abstract class RunQueueRepository {
  // The actor with what runs of it for the member (RunConfiguration). Read in the transaction open
  // in the call.
  abstract findActor(type: ActorType, owner: OwnerRef): Promise<RunActor | null>;

  // The queued or running session of a slot on a project, not a planned ticket's nor a follow-up.
  abstract findActiveOnSlot(query: ActiveSlotQuery): Promise<ActiveSessionRef | null>;

  // The member's own: a session another member queued on the plan — its owner before a Reassign —
  // is not theirs to join, and is dropped when it is prepared (RunOwnerRulesUtils).
  abstract findQueuedTurn(
    owner: OwnerRef,
    planId: string,
    actorId: string,
  ): Promise<QueuedRunView | null>;

  abstract hasActiveForPlan(owner: OwnerRef, planId: string, actorId: string): Promise<boolean>;

  abstract findActiveForPlanTicket(
    owner: OwnerRef,
    planTicketId: string,
  ): Promise<QueuedRunView | null>;

  // How many sessions each slot of an actor has queued or running in the organization. Read in the
  // transaction open in the call.
  abstract loadBySlot(owner: OwnerRef, actorId: string): Promise<SlotLoad[]>;

  // The queued runs, oldest first, with everything their preparation reads.
  abstract queued(): Promise<PlannableRun[]>;

  // Moves each session still queued, and still the old owner's, to the new owner, its project and
  // the resolver given to it, in the transaction open in the call: one started meanwhile stays.
  abstract reassignQueued(reassignment: RunReassignment): Promise<void>;

  // At start, the members who have runs left running: each one's Runner is waited for.
  abstract ownersOfRunning(): Promise<OwnerRef[]>;

  // Of these runs of the members — a person's in every tenant of theirs, whose Runner reported them
  // —, the ones still running whose token's hash is their row's (D94), with what their dispatch
  // reads.
  abstract findRunning(
    owners: readonly OwnerRef[],
    reported: readonly ReportedRunHash[],
  ): Promise<RunningRun[]>;

  // The runs running now of these members — a person's, in every tenant of theirs —, each with whose it
  // is.
  abstract runningOf(owners: readonly OwnerRef[]): Promise<OwnedRun[]>;

  abstract findStatus(tenant: TenantRef, id: string): Promise<RunStatusOf | null>;

  // The member's active sessions of a plan: its planner and publisher turns, the sessions on its
  // tickets.
  abstract activeIdsOfPlan(owner: OwnerRef, planId: string): Promise<string[]>;

  // The queued or running sessions of a plan ticket's implementation.
  abstract activeIdsOfPlanTicket(tenant: TenantRef, planTicketId: string): Promise<string[]>;

  // The active sessions working on a resolvers' ticket: its follow-ups (a review, a resumption, a
  // fix of the build), and the sessions with no ticket of their own that it is linked to. A session
  // that implements or follows up another ticket is not one, though it touched this one (a resolver
  // reads every pull request of its slot). The owner's only: another member's sessions on the key are
  // theirs to stop (D68).
  abstract activeIdsOfTicket(owner: OwnerRef, ref: TicketRef): Promise<string[]>;
}

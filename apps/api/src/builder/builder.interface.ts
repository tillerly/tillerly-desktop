import type { PeriodPlace } from '../common/common.interface';
import type { ImportTicketInput } from '../plans/plans.interface';
import type { TicketStatus } from '../work/work.types';
import type {
  BuilderStep,
  BuilderStepDetail,
  BuilderStepState,
  BuilderStepViewState,
  BuilderTicketOrigin,
  BuilderTicketStatus,
  BuilderTicketView,
} from './builder.types';
import type { OwnerChange, OwnerRef } from '../tenancy/tenancy.interface';
import type { OwnerView } from '../tenancy/tenancy.types';

export interface BuilderStepRecord {
  step: BuilderStep;
  state: BuilderStepState;
  attempt: number;
  detail: BuilderStepDetail;
  startedAt: Date | null;
  finishedAt: Date | null;
}

// What a Builder ticket's view is composed of beside its record (BuilderTicketMapper.toView), read for
// the whole list at once: its current Step, its Delivery ticket, its owner by name
// (MembersService.ownersOf), whether the viewer may reassign it (MembersService.reassignableOwners),
// and its Steps in the states they show (StepSessionUtils.shownStepsOf, D219).
export interface BuilderTicketFacts {
  currentStep: BuilderStep | null;
  deliveryTicket: BuilderTicketView['deliveryTicket'];
  owner: OwnerView;
  reassignable: boolean;
  steps: ShownStep[];
}

// A Step as its view shows it: queued, with its session's blocked reason, while that session waits to
// start (D219); else in its stored state, with no reason.
export interface ShownStep {
  record: BuilderStepRecord;
  state: BuilderStepViewState;
  blockedReason: string | null;
}

export interface BuilderTicketRecord {
  id: string;
  tenantId: string;
  // The member who started it (D19): only they cancel it (D50).
  owner: OwnerRef;
  key: string;
  summary: string;
  projectId: string;
  projectName: string;
  origin: BuilderTicketOrigin;
  // Its own plan, when it was started; none for a planned one.
  planId: string | null;
  // The plan ticket it is, when it is planned (D80).
  planTicket: BuilderPlanTicket | null;
  status: BuilderTicketStatus;
  qaDoneCommit: string | null;
  qaDoneAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  steps: BuilderStepRecord[];
}

// The plan ticket a planned Builder ticket is (D80).
export interface BuilderPlanTicket {
  id: string;
  planId: string;
  planTitle: string;
  position: number;
}

export interface NewBuilderTicket {
  // Who started it, or whose plan it is of: its sessions run on their Runner (D19).
  owner: OwnerRef;
  key: string;
  summary: string;
  projectId: string;
  origin: BuilderTicketOrigin;
  planTicketId: string | null;
}

// A plan's active Builder tickets moving with it to another member (Reassign, D59), each told on its
// timeline by an OwnerChanged that names the two members as they are named now.
export interface BuilderReassignment extends OwnerChange {
  planId: string;
  fromName: string;
  toName: string;
}

// What Cancel does besides taking the ticket out of the Builder, by its origin: before, what keeps
// it from coming back; after, what goes with it.
export interface CancelRelease {
  // At the instant of the cancel, which `refused` undoes by.
  before(viewer: OwnerRef, ticket: BuilderTicketRecord, at: Date): Promise<void>;
  // The ticket did not go out: what `before` did is undone.
  refused(viewer: OwnerRef, ticket: BuilderTicketRecord, at: Date): Promise<void>;
  after(viewer: OwnerRef, ticket: BuilderTicketRecord): Promise<void>;
}

// What decides whether a published ticket of a plan enters the Builder: whether its Builder ticket
// was cancelled, and the status of its resolvers' ticket.
export interface PlannedEntryFacts {
  withdrawn: boolean;
  deliveryStatus: TicketStatus | null;
}

// What a Step becomes: its state, the detail to merge into its own, and whether it starts again.
export interface StepChange {
  step: BuilderStep;
  state: BuilderStepState;
  detail?: BuilderStepDetail;
  newAttempt?: boolean;
}

// What the Builder does with a fact: the Steps it moves, what the ticket becomes, and whether the
// implementation of its plan is requested (once the publisher published T1).
export interface BuilderReaction {
  changes: StepChange[];
  status?: BuilderTicketStatus;
  qaDoneCommit?: string;
  requestImplementation?: boolean;
}

// A Builder ticket bound to its plan, right after Start wrote both.
export interface BoundStart {
  id: string;
  planId: string;
  owner: OwnerRef;
}

// What a Start does by its mode (START_MODE): how the plan of T1 is created, and what follows once
// it is bound to the Builder ticket.
export interface StartStrategy {
  importPlan(input: ImportTicketInput): Promise<string>;
  afterPlan(start: BoundStart): Promise<void>;
}

// A head commit announced, and the one its Delivery ticket's pull request is at when the fact is
// delivered (null: none): they differ when the fact is late, a newer head announced since.
export interface HeadCommitFacts {
  commit: string;
  headCommit: string | null;
}

// What the flow reads, besides the ticket, to react to the end of the revision.
export interface RevisionFacts {
  // T1 was edited in the plan since it was imported: the publisher must update Jira.
  ticketChanged: boolean;
}

export interface BuilderReactionInput {
  ticket: BuilderTicketRecord;
  reaction: BuilderReaction;
  at: Date;
}

// A ticket that is in the Builder.
export interface BuilderTicketRef {
  id: string;
  key: string;
}

// How a Step moves (BuilderFlowUtils): to a state, from the states it may move from (any, when none
// are named), with detail to merge and whether it starts again.
export interface StepMove {
  from?: readonly BuilderStepState[];
  detail?: BuilderStepDetail;
  newAttempt?: boolean;
}

// A Builder ticket merged in a window, as Outcomes counts it (D149): its key, its owner now, when
// it started and when its merge Step was done (the time to merge), the period and bucket of its
// merge in the viewer's time zone, and what links its sessions to it — its own plan, else the
// planned ticket it is.
export interface MergedBuilderTicket extends PeriodPlace {
  key: string;
  ownerId: string;
  startedAt: Date;
  mergedAt: Date;
  planId: string | null;
  planTicketId: string | null;
}

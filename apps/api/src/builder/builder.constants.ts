import type {
  BuilderStep,
  BuilderStepState,
  BuilderTicketOrigin,
  BuilderTicketStatus,
  HasPlanTicketKey,
  StartMode,
  TimelineEventName,
  WithPlanKey,
} from './builder.types';
import type { BuilderReaction } from './builder.interface';

// The flow, in its order: each Step blocks the next one.
export const BUILDER_FLOW: readonly BuilderStep[] = [
  'plan',
  'publish',
  'resolve',
  'pull_request',
  'ci',
  'qa',
  'merge',
];

// The Steps of a new Builder ticket, by its origin. Started: its plan's first turn is about to be
// queued; started without a plan, a reaction then skips plan and publish
// (BuilderFlowUtils.onStartedWithoutPlan). Planned: its plan was designed and published on Plans,
// and its implementation requested (D80).
export const START_STATES: Readonly<
  Record<BuilderTicketOrigin, Readonly<Record<BuilderStep, BuilderStepState>>>
> = {
  started: {
    plan: 'running',
    publish: 'pending',
    resolve: 'pending',
    pull_request: 'pending',
    ci: 'pending',
    qa: 'pending',
    merge: 'pending',
  },
  planned: {
    plan: 'done',
    publish: 'done',
    resolve: 'pending',
    pull_request: 'pending',
    ci: 'pending',
    qa: 'pending',
    merge: 'pending',
  },
};

// A Builder ticket of a plan ticket is planned; any other was started. One whose plan was deleted,
// done or declined by then, keeps its history as started, with no plan.
export const BUILDER_ORIGIN: Readonly<Record<HasPlanTicketKey, BuilderTicketOrigin>> = {
  true: 'planned',
  false: 'started',
};

// The mode of a Start, by its body's withPlan: absent is with a plan.
export const START_MODE: Readonly<Record<WithPlanKey, StartMode>> = {
  true: 'withPlan',
  undefined: 'withPlan',
  false: 'withoutPlan',
};

// A Step in one of these is past: the current Step is the first one that is not.
export const PASSED_STATES: ReadonlySet<BuilderStepState> = new Set(['done', 'skipped']);

// A Step in one of these has not started, or is to start again: when it started is cleared.
export const UNSTARTED_STATES: ReadonlySet<BuilderStepState> = new Set(['pending']);

// A Step in one of these has finished, and keeps when it did.
export const FINISHED_STATES: ReadonlySet<BuilderStepState> = new Set([
  'done',
  'skipped',
  'failed',
  'closed',
]);

// How many facts of the outbox a Builder ticket's timeline shows, newest first.
export const TIMELINE_LIMIT = 100;

// The names a Builder ticket's timeline reads from the outbox: every TimelineEventName (a spec holds
// the list to the type), so that RunBlocked, HumanActionOpened and PermissionRequestAsked take none
// of its TIMELINE_LIMIT.
export const TIMELINE_EVENTS: readonly TimelineEventName[] = [
  'RunQueued',
  'RunStarted',
  'RunFinished',
  'ImplementationRequested',
  'PlanPublished',
  'PlanPublishFailed',
  'OwnerChanged',
  'TicketStatusChanged',
  'HeadCommitChanged',
  'BuildChanged',
];

// A Builder ticket is cancelled until it is merged: active, at any Step, or declined.
export const CANCELLABLE_STATUSES: readonly BuilderTicketStatus[] = ['active', 'declined'];

// What a fact that moves no Step returns (BuilderFlowUtils).
export const NO_REACTION: BuilderReaction = { changes: [] };

// Where a Step can still move from, before it is done.
export const OPEN_STEP_STATES: readonly BuilderStepState[] = [
  'pending',
  'running',
  'waiting',
  'needs_you',
  'failed',
];

// The states a Step leaves when its session starts — the planner's and the publisher's from an open
// state, a resolver's from done too, as a new attempt (BuilderFlowUtils) —: a Step in one of them
// whose session waits to start says queued until it starts (D219). The other Steps have no session.
export const QUEUED_FROM: Readonly<Record<BuilderStep, ReadonlySet<BuilderStepState>>> = {
  plan: new Set(OPEN_STEP_STATES),
  publish: new Set(OPEN_STEP_STATES),
  resolve: new Set(OPEN_STEP_STATES.concat('done')),
  pull_request: new Set(),
  ci: new Set(),
  qa: new Set(),
  merge: new Set(),
};

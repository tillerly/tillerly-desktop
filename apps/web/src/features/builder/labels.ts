import type {
  BuilderStep,
  BuilderStepState,
  BuilderTicketOrigin,
  BuilderTicketStatus,
  TimelineEventName,
} from '@tillerly/contracts/builder/builder.types';
import type { ParseKeys } from 'i18next';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';
import type { TicketGroup } from './ticket-groups';

// The Builder's label tables, keys of its bundle: what Cancel says and what Reassign moves by
// origin, the Steps, a Step's state and a ticket's status as tones, the timeline's events, the
// groups' headings, a state's glyph and its segment on the rail.
export type BuilderKey = ParseKeys<'builder'>;

export interface BuilderStateLabel extends ToneLabel<'builder'> {
  // An agent or a check works on it now: the badge spins.
  live: boolean;
}

// What Cancel says it does, by how the ticket came in: a started one's plan goes with it; a planned
// one stays in its plan, not started again (D80).
export const CANCEL_DESCRIPTION: Record<BuilderTicketOrigin, BuilderKey> = {
  started: 'actions.cancelDescription',
  planned: 'actions.cancelDescriptionPlanned',
};

// What the row's menu offers to move: a started ticket with its own plan, a planned one only with the
// whole plan of Plans it is a ticket of.
export const REASSIGN_ACTION: Record<BuilderTicketOrigin, BuilderKey> = {
  started: 'actions.reassign',
  planned: 'actions.reassignPlan',
};

export const STEP_LABEL: Record<BuilderStep, BuilderKey> = {
  plan: 'steps.plan',
  publish: 'steps.publish',
  resolve: 'steps.resolve',
  pull_request: 'steps.pull_request',
  ci: 'steps.ci',
  qa: 'steps.qa',
  merge: 'steps.merge',
};

// One tone per state (CONTEXT.md decisions): in progress is the primary badge, a problem the
// destructive one, what waits on the member needs-you, on somebody else waiting, what is done ok.
export const STEP_STATE: Record<BuilderStepState, BuilderStateLabel> = {
  pending: { tone: 'neutral', label: 'stepState.pending', live: false },
  running: { tone: 'accent', label: 'stepState.running', live: true },
  waiting: { tone: 'waiting', label: 'stepState.waiting', live: false },
  needs_you: { tone: 'needs-you', label: 'stepState.needs_you', live: false },
  done: { tone: 'ok', label: 'stepState.done', live: false },
  skipped: { tone: 'neutral', label: 'stepState.skipped', live: false },
  failed: { tone: 'err', label: 'stepState.failed', live: false },
  closed: { tone: 'neutral', label: 'stepState.closed', live: false },
};

export const TICKET_STATUS: Record<BuilderTicketStatus, BuilderStateLabel> = {
  active: { tone: 'accent', label: 'status.active', live: false },
  done: { tone: 'ok', label: 'status.done', live: false },
  declined: { tone: 'neutral', label: 'status.declined', live: false },
};

export const TIMELINE_LABEL: Record<TimelineEventName, BuilderKey> = {
  RunQueued: 'timeline.RunQueued',
  RunStarted: 'timeline.RunStarted',
  RunFinished: 'timeline.RunFinished',
  ImplementationRequested: 'timeline.ImplementationRequested',
  PlanPublished: 'timeline.PlanPublished',
  PlanPublishFailed: 'timeline.PlanPublishFailed',
  OwnerChanged: 'timeline.OwnerChanged',
  TicketStatusChanged: 'timeline.TicketStatusChanged',
  HeadCommitChanged: 'timeline.HeadCommitChanged',
  BuildChanged: 'timeline.BuildChanged',
};

// The heading of each group of the list; the done and the declined tickets are one group, headed by
// their status.
export const TICKET_GROUP_LABEL: Record<TicketGroup, BuilderKey | null> = {
  needsYou: 'list.groups.needsYou',
  working: 'list.groups.working',
  waitingOnOthers: 'list.groups.waitingOnOthers',
  all: null,
};

// A Step's state as a shape (D139): what waits for the member is the solid dot, a problem the red
// square, a session at work the turning ring; what is not reached, closed or not needed says nothing.
export const STEP_GLYPH: Record<BuilderStepState, GlyphState> = {
  pending: 'unset',
  running: 'running',
  waiting: 'waiting',
  needs_you: 'needs-you',
  done: 'done',
  skipped: 'done',
  failed: 'failed',
  closed: 'unset',
};

// A Step's segment on the rail of a Builder ticket: dark green once it is done, pale green when it was
// passed by, the bright green line pulsing while a session is at work on it (D148); black when it
// waits for the member, grey while somebody else has it, light grey until it is reached, hatched
// in red when it failed (D139, design/dashboard/03-COMPONENTS.md, StepRail).
export const RAIL_SEGMENT: Record<BuilderStepState, string> = {
  pending: 'bg-step-pending',
  running: 'bg-success-line motion-safe:animate-pulse',
  waiting: 'bg-step-waiting',
  needs_you: 'bg-foreground',
  done: 'bg-success',
  skipped: 'bg-success-soft',
  failed: 'hatch-destructive',
  closed: 'bg-step-pending',
};

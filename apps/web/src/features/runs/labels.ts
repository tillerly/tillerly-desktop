import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { RunTrigger } from '@tillerly/contracts/runs/runs.types';
import type { RunPromptKind } from '@tillerly/contracts/runs/views/views.types';
import type { ParseKeys } from 'i18next';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';

// The tones and the keys of the `runs` bundle a session's page and its badges read: its status
// (`RUN_STATUS`, `RUN_WAITING`), its trigger, its prompt, what Stop and Cancel say and ask first
// (`RUN_STOP`, `RUN_STOP_CONFIRM`), how it ended (`RUN_ENDED`), and the agents of the cost bars.
export type RunsKey = ParseKeys<'runs'>;

export type RunStatusLabel = ToneLabel<'runs'>;

// The badge of each status of a session: one tone per state, on every page (CONTEXT.md, Dashboard).
export const RUN_STATUS: Record<RunStatus, RunStatusLabel> = {
  queued: { tone: 'waiting', label: 'status.queued' },
  running: { tone: 'accent', label: 'status.running' },
  succeeded: { tone: 'ok', label: 'status.succeeded' },
  failed: { tone: 'err', label: 'status.failed' },
  cancelled: { tone: 'neutral', label: 'status.cancelled' },
};

// A queued session with a blocked reason needs the member: its tone, and its own word.
export const RUN_WAITING: RunStatusLabel = { tone: 'needs-you', label: 'status.waiting' };

// How a session was queued, among its facts.
export const RUN_TRIGGER: Record<RunTrigger, { label: RunsKey }> = {
  schedule: { label: 'trigger.schedule' },
  manual: { label: 'trigger.manual' },
};

// The prompt a session ran, among its facts, when it names no version: the Default prompt, or a
// first-version Custom prompt, whose text was not kept. A version is named (promptFactOf).
export const RUN_PROMPT: Record<Exclude<RunPromptKind, 'version'>, RunsKey> = {
  default: 'prompt.default',
  firstVersion: 'prompt.firstVersion',
};

// The button that ends a session that is still active: a running one is stopped (its process is
// ended), any other is cancelled. The button shows only while the session is active (isActive).
export const RUN_STOP: Record<RunStatus, RunsKey> = {
  running: 'actions.stop',
  queued: 'actions.cancel',
  succeeded: 'actions.cancel',
  failed: 'actions.cancel',
  cancelled: 'actions.cancel',
};

// What Stop and Cancel ask first: a running session's process ends, a queued one leaves the
// queue.
export const RUN_STOP_CONFIRM: Record<
  RunStatus,
  { title: RunsKey; description: RunsKey; confirm: RunsKey }
> = {
  running: {
    title: 'actions.stopTitle',
    description: 'actions.stopDescription',
    confirm: 'actions.confirmStop',
  },
  queued: {
    title: 'actions.cancelTitle',
    description: 'actions.cancelDescription',
    confirm: 'actions.confirmCancel',
  },
  succeeded: {
    title: 'actions.cancelTitle',
    description: 'actions.cancelDescription',
    confirm: 'actions.confirmCancel',
  },
  failed: {
    title: 'actions.cancelTitle',
    description: 'actions.cancelDescription',
    confirm: 'actions.confirmCancel',
  },
  cancelled: {
    title: 'actions.cancelTitle',
    description: 'actions.cancelDescription',
    confirm: 'actions.confirmCancel',
  },
};

// The title of the notice of a session that ended with an error: cancelled, or else failed (a
// session with an error never succeeded).
export const RUN_ENDED: Record<RunStatus, RunsKey> = {
  cancelled: 'status.cancelled',
  queued: 'status.failed',
  running: 'status.failed',
  succeeded: 'status.failed',
  failed: 'status.failed',
};

// An agent on a bar of the cost by agent: the resolvers are several, the others one each.
export const COST_ACTOR: Record<ActorType, RunsKey> = {
  planner: 'costs.actors.planner',
  resolver: 'costs.actors.resolver',
  triage: 'costs.actors.triage',
  publisher: 'costs.actors.publisher',
};

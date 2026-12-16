import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { RunTrigger } from './runs.types';
import { MINUTE_MS } from '../common/common.constants';
import { RUNNER_RECONNECT_TOLERANCE_MS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';

// A run waiting for its slot, or holding it.
export const ACTIVE_RUN_STATUSES: readonly RunStatus[] = ['queued', 'running'];

export const FINISHED_RUN_STATUSES: readonly RunStatus[] = ['succeeded', 'failed', 'cancelled'];

// How many times a follow-up is queued when the one holding runs_one_queued_follow_up_per_ticket
// starts before it is read (D60): each attempt lost needs a follow-up that starts as another is
// queued, so a third is already rare; past it, the collision is the caller's error.
export const QUEUE_FOLLOW_UP_ATTEMPTS = 3;

// At start, the least the queue waits for a member's Runner to report the runs it left running before
// it marks them interrupted: a Runner that reports them keeps them. Long enough for a Runner retrying
// every few seconds to notice the API is back and check its harness. The most is what is left of
// RUNNER_RECONNECT_TOLERANCE_MS since the Runner was last seen.
export const RUNNER_GRACE_MS = 20_000;

// Why a running run is unattended while it waits for its Runner, as the human must fix it.
export const RUNNER_DISCONNECTED = `The machine is not connected: the session goes on if it is back within ${RUNNER_RECONNECT_TOLERANCE_MS / MINUTE_MS} minutes`;

// Who started a session, as a refusal says it.
export const TRIGGER_WORDS: Record<RunTrigger, string> = {
  manual: 'by hand',
  schedule: 'by its schedule',
};

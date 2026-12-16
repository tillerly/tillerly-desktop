import { SERVICE_REQUESTS } from '../runner-app.constants';
import type { AppBusy } from '../runner-app.types';
import type { RunnerServiceRequest } from '../runner-app.interface';
import type { Readiness, ReadinessStep } from './readiness.types';

// How long a Runner may stay silent before it is repaired, then before the repair is said to have
// failed (D205): longer than launchd and systemd take to start it, and than a pairing takes. An
// application not installed may be given another (--repair-after), as the end-to-end tests do.
export const REPAIR_AFTER_MS = 60_000;

// This machine's readiness as a state machine (D205): each state, and where each step takes it — a step
// not listed leaves it where it is, so that a failure is repaired once and said once.
export const READINESS_MOVES: Readonly<
  Record<Readiness, Readonly<Partial<Record<ReadinessStep, Readiness>>>>
> = {
  getting_ready: { answered: 'ready', late: 'repairing' },
  repairing: { answered: 'ready', late: 'failed' },
  ready: { silent: 'getting_ready' },
  failed: { answered: 'ready', try_again: 'repairing' },
};

// Whether a silence is counted in each state: until the Runner answers, or the failure is said.
export const SILENCE_COUNTED: Readonly<Record<Readiness, boolean>> = {
  getting_ready: true,
  repairing: true,
  ready: false,
  failed: false,
};

// Whether a command of the application under way holds the count: those that stop the Runner a moment
// for the person. A pairing or a start that does not end is a failure as any other.
export const BUSY_HOLDS: Readonly<Record<AppBusy, boolean>> = {
  starting: false,
  pairing: false,
  stopping: true,
  restarting: true,
  saving: true,
  unpairing: true,
};

// A service there already, repaired: written again with the variables it records — install would leave
// the person's out —, then started, one stopped until start too.
export const WRITE_AGAIN: readonly RunnerServiceRequest[] = [
  SERVICE_REQUESTS.rewrite,
  SERVICE_REQUESTS.start,
];

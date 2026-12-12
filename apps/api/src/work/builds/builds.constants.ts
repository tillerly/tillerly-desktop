import { DOMAIN_ERROR_STATUS, MINUTE_MS } from '../../common/common.constants';
import type { BuildState } from '../../connectors/ci/ci.types';

// How often the builds of the open pull requests are read: a red or green build shows on the
// Builder within a minute, at one CI call per open pull request.
export const BUILD_SYNC_MS = MINUTE_MS;

// The builds that fail a commit: failed, or cancelled before they passed (BuildStateUtils).
export const FAILED_BUILD_STATES: ReadonlySet<BuildState> = new Set<BuildState>([
  'failed',
  'cancelled',
]);

// A build stopped before it said anything about the code: a newer rebuild that was cancelled does
// not hide the one before it.
export const SILENT_BUILD_STATES: ReadonlySet<BuildState> = new Set<BuildState>(['cancelled']);

// A CI provider's rate limit reached: the member's other tickets would be refused too, so the rest of
// their tick is left until the next one.
export const BUILD_SYNC_RATE_LIMITED = DOMAIN_ERROR_STATUS.too_many;

// The loop's name: its @Interval's, first in each of its lines.
export const BUILD_SYNC = 'build-sync';

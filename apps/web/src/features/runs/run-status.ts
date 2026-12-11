import { ACTIVE_RUN_STATUSES } from '@tillerly/contracts/runs/runs.constants';
import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import { RUN_STATUS, RUN_WAITING, type RunStatusLabel } from './labels';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// A session waiting for its slot, or holding it: it can still change, so its page follows it.
export const isActive = (status: RunStatus): boolean => ACTIVE_RUN_STATUSES.includes(status);

// Stopped or cancelled while it is active, by its owner only.
export const isStoppable = (status: RunStatus, mine: boolean): boolean => mine && isActive(status);

// A queued session that cannot start yet: the blocked reason says what the member must fix. A
// running session with a reason is still running (its Runner is not connected, and may come back):
// its badge says so, and the reason is told beside it.
export const isWaiting = ({ status, blocked }: { status: RunStatus; blocked: boolean }): boolean =>
  blocked && status === 'queued';

// What the badge of a session shows: its status, or Waiting; the spinner while it runs.
export const runStatusBadge = ({
  status,
  blocked,
}: {
  status: RunStatus;
  blocked: boolean;
}): RunStatusLabel & { live: boolean } => {
  const label = isWaiting({ status, blocked }) ? RUN_WAITING : RUN_STATUS[status];
  return { tone: label.tone, label: label.label, live: status === 'running' };
};

// A session's glyph (D139): turning while it runs, the hollow ring while it waits its turn, the dot
// when it waits for the member, red when it failed, a check when it succeeded; cancelled, unset.
const RUN_GLYPH: Record<RunStatus, GlyphState> = {
  queued: 'waiting',
  running: 'running',
  succeeded: 'done',
  failed: 'failed',
  cancelled: 'unset',
};

export const runGlyphOf = ({ status, blocked }: { status: RunStatus; blocked: boolean }) =>
  isWaiting({ status, blocked }) ? 'needs-you' : RUN_GLYPH[status];

// Why a session waits, when it does: a queued one that cannot start yet, or a running one whose
// Runner is not connected. The API clears the reason when the session starts, when its Runner is
// back and when it ends; an ended session no longer waits.
export const waitingReasonOf = ({
  status,
  blockedReason,
}: Pick<RunView, 'status' | 'blockedReason'>): string | null =>
  isActive(status) ? blockedReason : null;

// The error a failed session ended with: the sessions table shows it under the badge. Why a
// session was cancelled is left to its page.
export const failureOf = ({ status, error }: Pick<RunView, 'status' | 'error'>): string | null =>
  status === 'failed' ? error : null;

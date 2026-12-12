import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { runStatusBadge } from '../run-status';

interface RunStatusBadgeProps {
  status: RunStatus;
  // The session has a blocked reason: queued, it shows as Waiting.
  blocked?: boolean;
}

// A session's status as a badge, its glyph and tone from `runStatusBadge`: Waiting, in the tone of
// what needs the member, instead of Queued when the session is queued with a blocked reason.
export const RunStatusBadge = ({ status, blocked = false }: RunStatusBadgeProps) => (
  <LabelledBadge ns="runs" badge={runStatusBadge({ status, blocked })} />
);

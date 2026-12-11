import type { RunStatus } from '@tillerly/runner/protocol/runs/runs.types';
import { LabelledBadge } from '@tillerly/ui/molecules/LabelledBadge';
import { runStatusBadge } from '../run-status';

interface RunStatusBadgeProps {
  status: RunStatus;
  // The session has a blocked reason: queued, it shows as Waiting.
  blocked?: boolean;
}

export const RunStatusBadge = ({ status, blocked = false }: RunStatusBadgeProps) => (
  <LabelledBadge ns="runs" badge={runStatusBadge({ status, blocked })} />
);

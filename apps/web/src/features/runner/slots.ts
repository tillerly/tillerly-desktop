import type { AgentRow } from '@/features/delivery';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// The figures of the member's Runner beside its name: its resolvers busy out of all of them, and
// the member's sessions queued.
export interface SlotCounts {
  busy: number;
  resolvers: number;
  queued: number;
}

// A resolver is busy while a session of its slot runs, or waits for the member; a session queued
// on it has not started.
const BUSY: Record<AgentRow['doing'], boolean> = {
  running: true,
  waitsForYou: true,
  queued: false,
  free: false,
};

// From the slots Work lists (agentRowsOf) and the member's active sessions.
export const slotCountsOf = (rows: readonly AgentRow[], runs: readonly RunView[]): SlotCounts => {
  const resolvers = rows.filter((row) => row.actorType === 'resolver');
  return {
    busy: resolvers.filter((row) => BUSY[row.doing]).length,
    resolvers: resolvers.length,
    queued: runs.filter((run) => run.status === 'queued').length,
  };
};

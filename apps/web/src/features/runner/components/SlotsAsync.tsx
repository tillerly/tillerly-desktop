import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import type { ReactNode } from 'react';
import { useActors } from '@/features/actors';
import { agentRowsOf, type AgentRow, useOpenHumanActions } from '@/features/delivery';
import { useMyActiveRuns } from '@/features/runs';
import { Async } from '@tillerly/ui/organisms/Async';

// What the slots are read from: the slots Work lists, and the member's active sessions.
export interface SlotsRead {
  rows: AgentRow[];
  runs: readonly RunView[];
}

interface SlotsAsyncProps {
  // While they are read.
  loading: ReactNode;
  children: (slots: SlotsRead) => ReactNode;
}

// The slots of the member's Runner as Work lists them (agentRowsOf): its agents, their sessions
// and what waits for the member, each read in its own turn — the same reads as Work's, shared.
export const SlotsAsync = ({ loading, children }: SlotsAsyncProps) => {
  const actors = useActors();
  const runs = useMyActiveRuns();
  const open = useOpenHumanActions();
  return (
    <Async query={actors} loading={loading}>
      {(actorList) => (
        <Async query={runs} loading={loading}>
          {(runList) => (
            <Async query={open} loading={loading}>
              {(openList) =>
                children({
                  rows: agentRowsOf({ actors: actorList, runs: runList, open: openList }),
                  runs: runList,
                })
              }
            </Async>
          )}
        </Async>
      )}
    </Async>
  );
};

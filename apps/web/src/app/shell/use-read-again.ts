import { useQueryClient } from '@tanstack/react-query';
import type { DesktopMachinePhase } from '@tillerly/desktop/bridge/bridge.types';
import { useEffect, useRef } from 'react';
import { runnerKeys } from '@/lib/query/keys/runner';
import { phaseMoved } from './runner-line';

// The member's machine read again from the API once Tillerly Desktop says its phase moved — started,
// stopped, repaired —: the pause, and every page that asks the API whether the machine is there, follow
// it at once rather than at the next poll, which waits SLOW_MS while it is offline.
export const useReadAgainOnPhase = (phase: DesktopMachinePhase | undefined): void => {
  const client = useQueryClient();
  const seen = useRef(phase);
  useEffect(() => {
    const before = seen.current;
    seen.current = phase;
    if (phaseMoved(before, phase)) {
      void client.invalidateQueries({ queryKey: runnerKeys.mine });
    }
  }, [client, phase]);
};

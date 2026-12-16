import { useQuery } from '@tanstack/react-query';
import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import { FAST_MS, SLOW_MS } from '@/lib/query/cadences';
import { runnerKeys } from '@/lib/query/keys/runner';
import { useWrite } from '@/lib/query/use-write';
import { chooseSessions, getMyRunner } from './api';
import { reachOf, RUNNER_ASKABLE, type RunnerReach } from './answer';
import { cadenceOf, type RunnerCadence } from './presence';

// The member's Runner as every page reads it, and whether it can be asked now.
//
// How often the member's Runner is read: every FAST_MS while a Runner just paired connects (within
// seconds of its pairing, D75), so that the page shows it online as soon as it does; else as the
// Runner comes and goes.
const CADENCE: Record<RunnerCadence, number> = {
  connecting: FAST_MS,
  online: SLOW_MS,
  offline: SLOW_MS,
  none: SLOW_MS,
};

// The member's Runner, read at its CADENCE: Settings › This machine, the status line of the sidebar, and
// every page that asks it something.
export const useMyRunner = () =>
  useQuery({
    queryKey: runnerKeys.mine,
    queryFn: getMyRunner,
    refetchInterval: (query) => CADENCE[cadenceOf(query.state.data?.runner ?? null)],
  });

// Pause, Resume and Stop now (D204): why the queued sessions wait changes with it, and Stop now ends
// the ones running.
export const useChooseSessions = () => useWrite(chooseSessions, ['runner', 'session']);

// Whether the member's Runner can be asked now, and what is said under the button that asks it,
// given its last answer: each feature says it in its own words (noteOf).
export const useRunnerAsk = <N>(
  answer: RunnerAnswer,
  noteOf: (reach: RunnerReach, answer: RunnerAnswer) => N,
): { canAsk: boolean; note: N } => {
  const reach = reachOf(useMyRunner().data);
  return { canAsk: RUNNER_ASKABLE[reach], note: noteOf(reach, answer) };
};

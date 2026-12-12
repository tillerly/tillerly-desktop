import { type QueryKey, useQuery } from '@tanstack/react-query';
import { overviewKeys } from '@/features/overview';
import { runKeys } from '@/features/runs';
import { FAST_MS, READ_ON_OPEN, SLOW_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import { pollingOf, reachOf, RUNNER_ASKABLE, type RunnerReach } from './answer';
import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import {
  getMyRunner,
  getPairing,
  getWorktrees,
  pairRunner,
  refreshWorktrees,
  removeWorktree,
  revokeRunner,
} from './api';
import { runnerKeys, runnerWrites } from './keys';
import { cadenceOf, isWholeCode, type RunnerCadence } from './pairing';
import { awaitedOf } from './worktrees';

// How often the member's Runner is read: every FAST_MS while a Runner just paired connects (within
// seconds of its pairing, D75), so that the page shows it online as soon as it does; else as the
// Runner comes and goes.
const CADENCE: Record<RunnerCadence, number> = {
  connecting: FAST_MS,
  online: SLOW_MS,
  offline: SLOW_MS,
  none: SLOW_MS,
};

// The reads and writes of Settings › Runner: the person's Runner read at its CADENCE, the Runner
// asking with a code, pairing and revoking, the worktrees with Refresh and Delete, and whether the
// Runner can be asked now (useRunnerAsk).
export const useMyRunner = () =>
  useQuery({
    queryKey: runnerKeys.mine,
    queryFn: getMyRunner,
    refetchInterval: (query) => CADENCE[cadenceOf(query.state.data?.runner ?? null)],
  });

// The Runner asking with the code typed (D77): read once the code is whole, never polled — when it
// asked does not change, and the page says how long ago from it —, read again when the page comes
// back into view, and never answered from a cache: the member decides on what asks now.
export const usePairing = (code: string) =>
  useQuery({
    queryKey: runnerKeys.pairing(code),
    queryFn: () => getPairing(code),
    enabled: isWholeCode(code),
    ...READ_ON_OPEN,
  });

// Pairing a Runner revokes the one before, and a revocation ends its sessions: the sessions and
// the alerts are read again, as after Revoke. The pairing it used is gone: its read ends, rather than
// read its 404 on the way out.
export const usePairRunner = () =>
  useWrite(pairRunner, runnerWrites().concat([runKeys.all, overviewKeys.all]), ({ code }) => [
    runnerKeys.pairing(code),
  ]);

export const useRevokeRunner = () =>
  useWrite(revokeRunner, runnerWrites().concat([runKeys.all, overviewKeys.all]));

// The worktrees of the member's Runner: read on mount, every FAST_MS while its
// answer to Refresh or to a Delete is awaited, and every SLOW_MS otherwise — a session that starts or
// ends changes which may be deleted.
export const useWorktrees = () =>
  useQuery({
    queryKey: runnerKeys.worktrees,
    queryFn: getWorktrees,
    refetchInterval: (query) => pollingOf(awaitedOf(query.state.data), SLOW_MS),
  });

// What a refusal of Refresh or Delete makes stale: the Runner, which went offline, and the worktrees —
// a session started on one, or it is no longer listed.
const REFUSAL_STALES = (): readonly QueryKey[] => [runnerKeys.mine, runnerKeys.worktrees];

// Refresh and Delete ask the Runner: the 202 says it was asked, and the worktrees read again say its
// answer is awaited. Nothing else changes until it answers.
export const useRefreshWorktrees = () =>
  useWrite(refreshWorktrees, [runnerKeys.worktrees], undefined, REFUSAL_STALES);

export const useRemoveWorktree = () =>
  useWrite(removeWorktree, [runnerKeys.worktrees], undefined, REFUSAL_STALES);

// Whether the member's Runner can be asked now, and what is said under the button that asks it,
// given its last answer: each feature says it in its own words (noteOf).
export const useRunnerAsk = <N>(
  answer: RunnerAnswer,
  noteOf: (reach: RunnerReach, answer: RunnerAnswer) => N,
): { canAsk: boolean; note: N } => {
  const reach = reachOf(useMyRunner().data);
  return { canAsk: RUNNER_ASKABLE[reach], note: noteOf(reach, answer) };
};

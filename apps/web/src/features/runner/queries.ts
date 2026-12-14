import { type QueryKey, useQuery } from '@tanstack/react-query';
import { READ_ON_OPEN, SLOW_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import { pollingOf } from '@/features/my-runner';
import {
  getPairing,
  getWorktrees,
  pairRunner,
  refreshWorktrees,
  removeWorktree,
  revokeRunner,
} from './api';
import { runnerKeys } from '@/lib/query/keys/runner';
import { isWholeCode } from './pairing';
import { awaitedOf } from './worktrees';

// The reads and writes of Settings › Runner: the Runner asking with a code, pairing and revoking,
// the worktrees with Refresh and Delete. The person's Runner itself, and whether it can be asked
// now, are my-runner's (useMyRunner, useRunnerAsk).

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
  useWrite(pairRunner, ['runner'], ({ code }) => [runnerKeys.pairing(code)]);

export const useRevokeRunner = () => useWrite(revokeRunner, ['runner']);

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
  useWrite(refreshWorktrees, ['worktrees'], undefined, REFUSAL_STALES);

export const useRemoveWorktree = () =>
  useWrite(removeWorktree, ['worktrees'], undefined, REFUSAL_STALES);

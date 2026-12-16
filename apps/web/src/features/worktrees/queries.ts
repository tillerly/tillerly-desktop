import { type QueryKey, useQuery } from '@tanstack/react-query';
import { SLOW_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import { pollingOf } from '@/features/my-runner';
import { getWorktrees, refreshWorktrees, removeWorktree } from './api';
import { runnerKeys } from '@/lib/query/keys/runner';
import { awaitedOf } from './worktrees';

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

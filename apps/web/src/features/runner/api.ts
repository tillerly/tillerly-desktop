import type {
  PairRunnerInput,
  MyRunnerView,
  PairingRequestView,
} from '@tillerly/contracts/runners/runners.types';
import { http } from '@/lib/http/client';
import { MY_RUNNER_PATH } from '@/features/my-runner';
import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

// The requests of Settings › Runner: the Runner asking with a code, the person's Runner paired and
// revoked (its read is my-runner's); the worktrees of the member's Runner read, listed again, one deleted.
//
// The Runner asking with a code, before Pair this Runner (D77).
export const getPairing = (code: string) =>
  http.get<PairingRequestView>(`/runners/pairings/${encodeURIComponent(code)}`);

export const pairRunner = (body: PairRunnerInput) => http.put<MyRunnerView>(MY_RUNNER_PATH, body);

export const revokeRunner = () => http.delete<void>(MY_RUNNER_PATH);

// The worktrees of the member's Runner: read; listed again, and one deleted, by the Runner,
// each answered on its own (202).
export const getWorktrees = () => http.get<WorktreesView>('/worktrees');

export const refreshWorktrees = () => http.post<void>('/worktrees/refresh');

export const removeWorktree = (id: string) => http.delete<void>(`/worktrees/${id}`);

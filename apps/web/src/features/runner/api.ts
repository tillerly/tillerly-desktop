import type {
  PairRunnerInput,
  MyRunnerView,
  PairingRequestView,
} from '@tillerly/contracts/runners/runners.types';
import { http } from '@/lib/http/client';
import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

// The requests of Settings › Runner: the person's Runner read, the Runner asking with a code, its
// pairing and its revocation; the worktrees of the member's Runner read, listed again, one deleted.
//
// A person's Runner, the same in every tenant of theirs (D175): out of the tenant's routes.
export const getMyRunner = () => http.get<MyRunnerView>('/runners/mine');

// The Runner asking with a code, before Pair this Runner (D77).
export const getPairing = (code: string) =>
  http.get<PairingRequestView>(`/runners/pairings/${encodeURIComponent(code)}`);

export const pairRunner = (body: PairRunnerInput) => http.put<MyRunnerView>('/runners/mine', body);

export const revokeRunner = () => http.delete<void>('/runners/mine');

// The worktrees of the member's Runner: read; listed again, and one deleted, by the Runner,
// each answered on its own (202).
export const getWorktrees = () => http.get<WorktreesView>('/worktrees');

export const refreshWorktrees = () => http.post<void>('/worktrees/refresh');

export const removeWorktree = (id: string) => http.delete<void>(`/worktrees/${id}`);

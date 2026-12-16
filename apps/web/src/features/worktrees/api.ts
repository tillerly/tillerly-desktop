import { http } from '@/lib/http/client';
import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

// The worktrees of the member's Runner: read; listed again, and one deleted, by the Runner,
// each answered on its own (202).
export const getWorktrees = () => http.get<WorktreesView>('/worktrees');

export const refreshWorktrees = () => http.post<void>('/worktrees/refresh');

export const removeWorktree = (id: string) => http.delete<void>(`/worktrees/${id}`);

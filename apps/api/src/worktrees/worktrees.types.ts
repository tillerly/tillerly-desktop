import type { z } from 'zod';
import type {
  worktreesViewSchema,
  worktreeViewSchema,
  worktreeProjectSchema,
  worktreeRemovalViewSchema,
} from './worktrees.validators';
// Why a session of the member keeps a worktree from being deleted: one is on its ticket, a resolver's
// is on its slot, or the worktree is of no project of theirs and one of theirs is queued or running.
export type WorktreeUse = 'ticket' | 'slot' | 'no_project';

export type WorktreesView = z.infer<typeof worktreesViewSchema>;

export type WorktreeView = z.infer<typeof worktreeViewSchema>;

export type WorktreeProject = z.infer<typeof worktreeProjectSchema>;

export type WorktreeRemovalView = z.infer<typeof worktreeRemovalViewSchema>;

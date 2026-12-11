import type { z } from 'zod';
import type {
  listedWorktreeSchema,
  reportedRemovalSchema,
  runnerWorktreesBodySchema,
  worktreeLayoutSchema,
  worktreeUnreadSchema,
} from './worktrees.validators';

export type WorktreeLayout = z.infer<typeof worktreeLayoutSchema>;
export type WorktreeUnread = z.infer<typeof worktreeUnreadSchema>;
export type ListedWorktree = z.infer<typeof listedWorktreeSchema>;
export type RunnerWorktreesBody = z.infer<typeof runnerWorktreesBodySchema>;

export type ReportedRemoval = z.infer<typeof reportedRemovalSchema>;

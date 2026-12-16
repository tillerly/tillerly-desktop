import type { WorktreeSummary } from './worktree-detail';
import type { ParseKeys } from 'i18next';

// A worktree's state in one word, on its row.
export const WORKTREE_SUMMARY: Record<WorktreeSummary, ParseKeys<'worktrees'>> = {
  removing: 'summary.removing',
  inUse: 'summary.inUse',
  unread: 'summary.unread',
  changed: 'summary.changed',
  clean: 'summary.clean',
};

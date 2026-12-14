import type { RunnerPresence } from '@/features/my-runner';
import type { WorktreeSummary } from './worktree-detail';
import type { ParseKeys } from 'i18next';

// The words of Settings › Runner, by state: a Runner's presence — its glyph is my-runner's
// (PRESENCE_GLYPH, D139) — and a worktree's state in one word.
//
// How a Runner's presence reads, first on its status line.
export const PRESENCE_LABEL: Record<RunnerPresence, ParseKeys<'runner'>> = {
  online: 'presence.online',
  connecting: 'presence.connecting',
  offline: 'presence.offline',
};

// A worktree's state in one word, on its row.
export const WORKTREE_SUMMARY: Record<WorktreeSummary, ParseKeys<'runner'>> = {
  removing: 'worktrees.summary.removing',
  inUse: 'worktrees.summary.inUse',
  unread: 'worktrees.summary.unread',
  changed: 'worktrees.summary.changed',
  clean: 'worktrees.summary.clean',
};

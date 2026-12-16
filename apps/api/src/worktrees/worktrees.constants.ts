import type { WorktreesState } from './worktrees.interface';
import type { WorktreeLayout } from '@tillerly/runner/protocol/worktrees/worktrees.types';

// Whether a worktree is of a layout before the slots' folders: Settings › Worktrees says so.
export const OLD_LAYOUT: Record<WorktreeLayout, boolean> = {
  slot: false,
  tickets: true,
  auto_resolver: true,
};

// Nothing asked, nothing listed: a member's worktrees before their Runner's first listing, or since the
// API started, or since they paired another Runner.
export const NO_WORKTREES: WorktreesState = {
  runnerId: null,
  askedAt: null,
  answeredAskAt: null,
  answeredAt: null,
  listedAt: null,
  worktrees: [],
  failure: null,
  removals: [],
};

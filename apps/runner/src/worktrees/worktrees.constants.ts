import { JSON_BODY_MAX_BYTES } from '../protocol/common/common.constants';
import type { WorktreeGitState } from './worktrees.interface';
import type { WorktreeUnread } from '../protocol/worktrees/worktrees.types';

// How long the Runner waits for git on one worktree, and to delete one.
export const WORKTREE_GIT_TIMEOUT_MS = 30_000;

// The rows of a listing of the worktrees sent at most this large, in bytes: half the body the API reads,
// the rest is the report around them, far smaller.
export const WORKTREES_LISTING_MAX_BYTES = JSON_BODY_MAX_BYTES / 2;

// What git says of a worktree it was not run in, and why.
export const UNREAD_STATE: Record<WorktreeUnread, WorktreeGitState> = {
  session: { branch: null, changedAt: null, uncommitted: null, notPushed: null, unread: 'session' },
  git: { branch: null, changedAt: null, uncommitted: null, notPushed: null, unread: 'git' },
};

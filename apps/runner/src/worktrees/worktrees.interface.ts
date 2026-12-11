import type { ScannedRepository } from '../protocol/projects/projects.interface';
import type {
  ListedWorktree,
  WorktreeLayout,
  WorktreeUnread,
} from '../protocol/worktrees/worktrees.types';

// Where a worktree the Runner listed is on its machine: the clone it is of, the folder of its layout
// beside the clone — which it never goes out of —, and for a ticket's repository its git data and the
// folder it is made in (D86); for a git worktree of the clone, its branch and its folder of the clone's
// git data (<clone>/.git/worktrees/<name>), git's own, which git is told rather than the worktree's
// `.git` — that one a session could have written.
export interface WorktreePlace {
  id: string;
  layout: WorktreeLayout;
  clone: string;
  layoutDir: string;
  worktree: string;
  gitData: string;
  partial: string;
  // Its slot's number and folder, whose session's sandbox writes it; none outside a slot's folder.
  slot: number | null;
  slotDir: string | null;
  branch: string | null;
}

// A worktree as the Runner lists it, and where it is.
export interface ListedWorktreeAt {
  listed: ListedWorktree;
  place: WorktreePlace;
}

// What git says of a worktree: none of it when it was not read, and why.
export interface WorktreeGitState {
  branch: string | null;
  changedAt: string | null;
  uncommitted: boolean | null;
  notPushed: number | null;
  unread: WorktreeUnread | null;
}

// A block of `git worktree list --porcelain -z`: the worktree's folder and its branch, none when
// detached.
export interface PorcelainWorktree {
  worktree: string;
  branch: string | null;
}

// The Runner's worktrees as it listed them now, as much of them as is sent; none and why, when it
// could not.
export interface RunnerWorktreesListing {
  worktrees: ListedWorktree[] | null;
  failure: string | null;
}

// How the Runner finds, checks, reads and deletes the worktrees of one layout beside a clone (step
// 7.5c): WorktreeListingService picks one by the layout of each place.
export interface WorktreeLayoutStrategy {
  // Its worktrees beside the clone, whole or not: each is checked in the clone's turn.
  placesOf(clone: ScannedRepository, signal: AbortSignal): Promise<WorktreePlace[]>;
  // Whether a place is still a worktree of the Runner, whole, nothing in its path a link.
  isWhole(place: WorktreePlace): Promise<boolean>;
  // What git says of it; a git that cannot say throws.
  stateOf(place: WorktreePlace, signal: AbortSignal): Promise<WorktreeGitState>;
  remove(place: WorktreePlace, signal: AbortSignal): Promise<void>;
}

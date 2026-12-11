import type { ListedWorktree } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import type { WorktreeUse, WorktreeProject } from './worktrees.types';

// A deletion asked of the member's Runner: of which worktree, when, and — once the Runner answered —
// when and why it failed, if it did. One that succeeded is no longer kept.
export interface WorktreeRemoval {
  worktree: string;
  askedAt: Date;
  answeredAt: Date | null;
  failure: string | null;
}

// The worktrees of a member's Runner, kept in the API's memory (no table): the Runner that listed them
// — another one's listing starts over —, the listing asked last and when, which ask the last answer
// followed and when it arrived, when a listing last arrived, what it held and why it failed, and the
// deletions asked of it.
export interface WorktreesState {
  runnerId: string | null;
  askedAt: Date | null;
  answeredAskAt: Date | null;
  answeredAt: Date | null;
  listedAt: Date | null;
  worktrees: ListedWorktree[];
  failure: string | null;
  removals: WorktreeRemoval[];
}

// What decides whether a session of the member keeps a worktree from being deleted: the projects of
// its clone, its ticket's folder, and the slot it is of — its folder's, else the ticket's.
export interface WorktreeTicket {
  projectIds: readonly string[];
  ticket: string;
  slot: number | null;
}

// Of a worktree: the member's project it is of, its ticket and its Builder ticket, and what keeps it
// from being deleted.
export interface WorktreeUseOf {
  project: WorktreeProject | null;
  ticket: WorktreeTicket;
  builderTicketId: string | null;
  use: WorktreeUse | null;
}

// What the use rules read: the worktree's ticket, and a session of the member queued or running.
export interface WorktreeUseFacts {
  ticket: WorktreeTicket;
  run: {
    projectId: string | null;
    ticketKey: string | null;
    slot: number;
    onSlot: boolean;
  };
}

export interface WorktreeUseRule {
  holds: (facts: WorktreeUseFacts) => boolean;
  use: WorktreeUse;
}

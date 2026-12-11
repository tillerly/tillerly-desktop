import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

// The worktrees of the person's Runner as it last listed them, in the fake's memory.
export interface WorktreesState {
  view: WorktreesView;
}

// A worktree of the example, the facts its view is built from.
export interface ExampleWorktree {
  id: string;
  ticket: string;
  builderTicketId: string;
  repository: string;
  projectId: string;
  projectName: string;
  branch: string;
  hoursAgo: number;
  uncommitted: boolean;
  notPushed: number;
  inUse: boolean;
}

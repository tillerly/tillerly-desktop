import { Injectable } from '@nestjs/common';
import { OLD_LAYOUT } from './worktrees.constants';
import type { RunnerAnswer } from '../runners/runners.types';
import type { WorktreesState } from './worktrees.interface';
import type { ListedWorktree } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import type {
  WorktreeProject,
  WorktreeRemovalView,
  WorktreesView,
  WorktreeView,
} from './worktrees.types';

// A worktree as Settings › Worktrees shows it: what the Runner listed, the member's project it is of,
// whether a session of theirs keeps it, and its deletion asked last.
@Injectable()
export class WorktreeMapper {
  // The listing of a member's worktrees as Settings › Worktrees reads it, each worktree as toView made it.
  toListingView(
    { listedAt, failure }: WorktreesState,
    answer: RunnerAnswer,
    worktrees: WorktreeView[],
  ): WorktreesView {
    return { answer, listedAt: listedAt?.toISOString() ?? null, failure, worktrees };
  }

  toView(
    listed: ListedWorktree,
    {
      project,
      builderTicketId,
      inUse,
      removal,
    }: {
      project: WorktreeProject | null;
      builderTicketId: string | null;
      inUse: boolean;
      removal: WorktreeRemovalView | null;
    },
  ): WorktreeView {
    return {
      id: listed.id,
      ticket: listed.folder,
      builderTicketId,
      repository: listed.repository,
      project,
      branch: listed.branch,
      changedAt: listed.changedAt,
      uncommitted: listed.uncommitted,
      notPushed: listed.notPushed,
      unread: listed.unread,
      oldLayout: OLD_LAYOUT[listed.layout],
      path: listed.path,
      inUse,
      removal,
    };
  }
}

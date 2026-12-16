import { ConflictError, NotFoundError, RejectedError } from '../common/domain-error';

// On the Runner: a worktree asked to be deleted that it does not find now — deleted meanwhile.
export class WorktreeGone extends NotFoundError {
  readonly code = 'WORKTREE_GONE';

  constructor() {
    super('This worktree is no longer on this machine');
  }
}

// On the Runner: a worktree in the folder of a slot a session of it runs in now, which writes there.
export class WorktreeSlotBusy extends ConflictError {
  readonly code = 'WORKTREE_SLOT_BUSY';

  constructor(slot: number | null) {
    super(`A session runs in the folder of slot ${slot ?? '?'}: delete this worktree once it ends`);
  }
}

// On the Runner: git did not delete a worktree of the clone, in its words.
export class WorktreeNotRemoved extends RejectedError {
  readonly code = 'WORKTREE_NOT_REMOVED';

  constructor(reason: string) {
    super(`Could not delete the worktree: ${reason}`);
  }
}

// What the Runner was listing or deleting of its worktrees when it was revoked, or stopped: not done,
// and not sent.
export class WorktreesStopped extends RejectedError {
  readonly code = 'WORKTREES_STOPPED';

  constructor() {
    super('Stopped: the machine was revoked, or is stopping');
  }
}

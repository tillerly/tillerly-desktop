import { ConflictError, NotFoundError } from '../common/domain-error';

// A worktree the member's Runner did not list last: deleted meanwhile, or the listing is older.
export class WorktreeNotListed extends NotFoundError {
  readonly code = 'WORKTREE_NOT_LISTED';

  constructor() {
    super('This worktree is not in the last listing of your machine: refresh it');
  }
}

// A worktree whose ticket a session of the member is queued or running on: its work is the session's.
export class WorktreeInUse extends ConflictError {
  readonly code = 'WORKTREE_IN_USE';

  constructor(ticket: string) {
    super(`A session of yours is queued or running on ${ticket}: delete its worktree once it ends`);
  }
}

// A worktree of a slot a resolver's session of the member is queued or running on: it works on every
// open ticket of its slot.
export class WorktreeSlotInUse extends ConflictError {
  readonly code = 'WORKTREE_SLOT_IN_USE';

  constructor(slot: number | null) {
    super(
      `A session of yours is queued or running on slot ${slot ?? '?'}: delete this worktree once it ends`,
    );
  }
}

// A worktree of no project of the member while one of their sessions is queued or running: which
// project it is of is not known, and so neither whether that session works in it.
export class WorktreeOfNoProjectInUse extends ConflictError {
  readonly code = 'WORKTREE_OF_NO_PROJECT_IN_USE';

  constructor() {
    super(
      'This worktree is of no project of yours, and a session of yours is queued or running: delete it once your sessions end',
    );
  }
}

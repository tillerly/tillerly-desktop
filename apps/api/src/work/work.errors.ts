import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RejectedError,
} from '../common/domain-error';

export class TicketNotFound extends NotFoundError {
  readonly code = 'TICKET_NOT_FOUND';

  constructor(id: string) {
    super(`Ticket ${id} not found`);
  }
}

export class TicketNotTracked extends NotFoundError {
  readonly code = 'TICKET_NOT_TRACKED';

  constructor(key: string) {
    super(`${key} is not tracked: claim it first`);
  }
}

export class TicketHeldByAnother extends ForbiddenError {
  readonly code = 'TICKET_HELD_BY_ANOTHER';

  constructor(key: string, holder: string) {
    super(`${key} belongs to ${holder}`);
  }
}

// One open ticket per branch in an organization (D136): a second one on it is refused, at Start and
// at a claim, which tickets_one_open_per_branch decides.
export class TicketBranchHeld extends ConflictError {
  readonly code = 'TICKET_BRANCH_HELD';

  constructor(branch: string) {
    super(`${branch} is the branch of another open ticket: start this one on another branch`);
  }
}

// A closed ticket opened again on a branch another open ticket took meanwhile (D136): it stays closed,
// tickets_one_open_per_branch refusing the change.
export class TicketBranchTaken extends ConflictError {
  readonly code = 'TICKET_BRANCH_TAKEN';

  constructor(subject: string) {
    super(`${subject} is on a branch another open ticket took since it closed: it stays as it is`);
  }
}

// A Delivery ticket of another member: only its owner changes, deletes or resumes it.
export class TicketNotYours extends ForbiddenError {
  readonly code = 'TICKET_NOT_YOURS';

  constructor(key: string) {
    super(`${key} is another member's ticket: only they change, delete or resume it`);
  }
}

// A resolver closes a ticket only as Bitbucket says its pull request is closed: a planned ticket
// marked merged starts the tickets it blocks.
export class PullRequestNotClosed extends RejectedError {
  readonly code = 'PULL_REQUEST_NOT_CLOSED';

  constructor(key: string, status: string, reason: string) {
    super(`${key} cannot be set ${status}: ${reason}. Its status is unchanged`);
  }
}

// A ticket cancelled from the Builder: no session changes it any more, until a new start
// claims it again.
export class TicketCancelled extends RejectedError {
  readonly code = 'TICKET_CANCELLED';

  constructor(key: string) {
    super(`${key} was cancelled from the Builder: leave it, it is no longer worked on`);
  }
}

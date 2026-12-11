import {
  ConflictError,
  NotFoundError,
  RejectedError,
  ForbiddenError,
} from '../common/domain-error';

export class BuilderTicketNotFound extends NotFoundError {
  readonly code = 'BUILDER_TICKET_NOT_FOUND';

  constructor(id: string) {
    super(`Builder ticket ${id} not found`);
  }
}

export class AlreadyInBuilder extends ConflictError {
  readonly code = 'ALREADY_IN_BUILDER';

  constructor(key: string) {
    super(`${key} is already in the Builder`);
  }
}

export class QaNotReady extends RejectedError {
  readonly code = 'QA_NOT_READY';

  constructor(key: string) {
    super(`QA of ${key} waits for a green build of its head commit`);
  }
}

export class BuilderTicketMerged extends RejectedError {
  readonly code = 'BUILDER_TICKET_MERGED';

  constructor(key: string) {
    super(`${key} is merged: a Builder ticket is cancelled only until its pull request is merged`);
  }
}

// A Builder ticket is its owner's work (D50): only the member who started it cancels it.
export class BuilderTicketNotYours extends ForbiddenError {
  readonly code = 'BUILDER_TICKET_NOT_YOURS';

  constructor(key: string) {
    super(`${key} was started by another member: only they act on it or cancel it`);
  }
}

// The cancel reads the ticket's pull request first, so that a merge is never cancelled: a code host
// that does not answer refuses it, rather than guessing.
export class PullRequestNotChecked extends ConflictError {
  readonly code = 'PULL_REQUEST_NOT_CHECKED';

  constructor(key: string, cause: string) {
    super(
      `The pull request of ${key} could not be read on the code host, so ${key} is not cancelled: try again (${cause})`,
    );
  }
}

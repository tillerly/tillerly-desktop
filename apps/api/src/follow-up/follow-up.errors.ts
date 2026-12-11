import { ConflictError, RejectedError } from '../common/domain-error';

export class TicketNotResumable extends RejectedError {
  readonly code = 'TICKET_NOT_RESUMABLE';

  constructor(key: string, status: string) {
    super(
      `${key} is ${status}: only a ticket waiting for a human, left in progress, or with an open pull request, can be resumed`,
    );
  }
}

export class TicketSessionActive extends ConflictError {
  readonly code = 'TICKET_SESSION_ACTIVE';

  constructor(key: string) {
    super(`${key} already has a session queued or running`);
  }
}

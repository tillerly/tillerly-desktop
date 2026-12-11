import { ConflictError, RejectedError } from '../../common/domain-error';

// A human action with no questions: it is ticked, not answered (D159).
export class HumanActionNotAsked extends RejectedError {
  readonly code = 'HUMAN_ACTION_NOT_ASKED';

  constructor(id: string) {
    super(`Human action ${id} asks no question: mark it as done`);
  }
}

// Its questions were answered already, or it was marked as done. The three refusals the member may
// meet on Work name its ticket, which they read there, not the item's id.
export class HumanActionAnswered extends ConflictError {
  readonly code = 'HUMAN_ACTION_ANSWERED';

  constructor(ticketKey: string | null) {
    super(
      `The questions on ${ticketKey ?? 'this item'} were answered already, or it was marked as done`,
    );
  }
}

// The answers are not one for each of its questions.
export class HumanActionAnswersMismatch extends RejectedError {
  readonly code = 'HUMAN_ACTION_ANSWERS_MISMATCH';

  constructor(id: string) {
    super(`Answer each question of human action ${id} once`);
  }
}

// Its ticket no longer waits for an answer: resumed, closed, or a session runs on it.
export class TicketNotWaiting extends ConflictError {
  readonly code = 'TICKET_NOT_WAITING';

  constructor(ticketKey: string | null) {
    super(
      `${ticketKey ?? 'Its ticket'} no longer waits for an answer: it was resumed or closed meanwhile`,
    );
  }
}

// The session that asked still runs on its ticket: answered once it ends, its resumption can start.
export class SessionStillRunning extends ConflictError {
  readonly code = 'SESSION_STILL_RUNNING';

  constructor(ticketKey: string | null) {
    super(`A session still runs on ${ticketKey ?? 'its ticket'}: answer once it ends`);
  }
}

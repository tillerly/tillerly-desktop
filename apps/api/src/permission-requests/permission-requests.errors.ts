import { ConflictError, ForbiddenError, NotFoundError } from '../common/domain-error';

export class PermissionRequestNotFound extends NotFoundError {
  readonly code = 'PERMISSION_REQUEST_NOT_FOUND';

  constructor(id: string) {
    super(`Permission request ${id} not found`);
  }
}

// A request of a teammate's session: only its member answers it (D50).
export class PermissionRequestNotYours extends ForbiddenError {
  readonly code = 'PERMISSION_REQUEST_NOT_YOURS';

  constructor(id: string) {
    super(`Permission request ${id} is another member's: only they answer it`);
  }
}

// Answered already, here or on another page: an answer is taken once.
export class PermissionRequestAnswered extends ConflictError {
  readonly code = 'PERMISSION_REQUEST_ANSWERED';

  constructor(id: string) {
    super(`This Permission request was answered already, here or on another page (${id})`);
  }
}

// Its session ended — the request closed with it, or about to be: an answer would reach no
// one.
export class PermissionRequestSessionEnded extends ConflictError {
  readonly code = 'PERMISSION_REQUEST_SESSION_ENDED';

  constructor(id: string) {
    super(`Its session ended: this Permission request is no longer answered (${id})`);
  }
}

// Always writes a rule of the member's Policy: refused when the target names none — a command with
// an operator or a quote, a tool of no connector of theirs, a destination that is not host:port.
export class PermissionAlwaysNotOffered extends ConflictError {
  readonly code = 'PERMISSION_ALWAYS_NOT_OFFERED';

  constructor(id: string) {
    super(
      `Permission request ${id} names no rule your Policy can keep: allow it once or for the session`,
    );
  }
}

// The Runner asked again for what its run already waits on, under another id
// (permission_requests_one_pending): the first one's answer is the answer.
export class PermissionRequestPending extends ConflictError {
  readonly code = 'PERMISSION_REQUEST_PENDING';

  constructor(runId: string) {
    super(`Run ${runId} already waits for an answer to the same request`);
  }
}

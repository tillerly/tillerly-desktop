import { NotFoundError, RejectedError } from '../common/domain-error';

// The proxy of a session could not listen: the session fails before its harness starts.
export class EgressNotStarted extends RejectedError {
  readonly code = 'EGRESS_NOT_STARTED';

  constructor(cause: string) {
    super(`The proxy of the session could not start: ${cause}`);
  }
}

// A session closed whose proxy was never opened.
export class EgressNotOpen extends NotFoundError {
  readonly code = 'EGRESS_NOT_OPEN';

  constructor(runId: string) {
    super(`No proxy is open for run ${runId}`);
  }
}

import type { ErrorAnswer, RequestIssue } from './common.types';
import { RejectedError } from './domain-error';

// A body, a query or a param that does not parse. The message is zod's readable summary: the paths
// and the rules, never the values received.
export class RequestRejected extends RejectedError {
  readonly code = 'REQUEST_REJECTED';

  constructor(
    message: string,
    readonly issues: RequestIssue[],
  ) {
    super(message);
  }

  answer(): ErrorAnswer {
    return { code: this.code, message: this.message, issues: this.issues };
  }
}

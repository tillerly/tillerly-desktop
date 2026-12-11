import { TooManyError, TooManyUntilError } from '../common/domain-error';
import { MINUTE_MS, SECOND_MS } from '../common/common.constants';
import { TOO_MANY_CODES_SENT } from './rate-limit.constants';

export class TooManyAuthFailures extends TooManyError {
  readonly code = 'TOO_MANY_AUTH_FAILURES';

  constructor() {
    super('Too many rejected tokens from this address: try again later.');
  }
}

// Past the wrong passwords of an address or of an email (D115): every sign-in of either is refused, the
// right one too, until the window ends.
export class TooManyAttempts extends TooManyError {
  readonly code = 'TOO_MANY_ATTEMPTS';

  constructor(waitMs: number) {
    super(`Too many attempts: try again in ${Math.max(1, Math.ceil(waitMs / MINUTE_MS))} minutes.`);
  }
}

// Past the codes an email may be sent: a registration's or a reset's, until the window
// ends, which Retry-After says.
export class TooManyCodesSent extends TooManyUntilError {
  readonly code = TOO_MANY_CODES_SENT;
  readonly retryAfterSeconds: number;

  constructor(waitMs: number) {
    super(
      `Too many codes sent to this email: try again in ${Math.max(1, Math.ceil(waitMs / MINUTE_MS))} minutes.`,
    );
    this.retryAfterSeconds = Math.max(1, Math.ceil(waitMs / SECOND_MS));
  }
}

import { Injectable } from '@nestjs/common';
import type { DomainError } from '../common/domain-error';
import { CODE_SEND_LIMITS } from './rate-limit.constants';
import { TooManyCodesSent } from './rate-limit.errors';
import type { FailureWindow } from './rate-limit.interface';
import { FailureWindowUtils } from './utils/failure-window.utils';

// The codes sent to each email: 3 in 15 minutes, a registration's and a reset's
// together, an email with no account counted as any other; past them, a send is refused 429
// TOO_MANY_CODES_SENT with the wait in Retry-After. Counted before the answer, in one synchronous step,
// so that sends in flight at once count each other. In memory, as the wrong passwords (D97): one
// instance, and a restart forgets. The address is the tokenless throttler's.
@Injectable()
export class CodeSendsService {
  private readonly windows = new Map<string, FailureWindow>();

  constructor(private readonly windowOf: FailureWindowUtils) {}

  // One more code sent to the email: the refusal when it is past its sends, which counts nothing; null
  // before.
  recordSend(email: string, at = Date.now()): DomainError | null {
    return this.windowOf.attempt(
      this.windows,
      [{ key: email, limits: CODE_SEND_LIMITS }],
      at,
      (waitMs) => new TooManyCodesSent(waitMs),
    );
  }
}

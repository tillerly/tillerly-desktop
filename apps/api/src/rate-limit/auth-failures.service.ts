import { Inject, Injectable } from '@nestjs/common';
import { MINUTE_MS } from '../common/common.constants';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import type { FailureLimits, FailureWindow, GuardedKey, LimitedKey } from './rate-limit.interface';
import type { FailureStrictness } from './rate-limit.types';
import { assertNoRefusal } from '../common/assert';
import type { TooManyAuthFailures } from './rate-limit.errors';
import { FAILURE_WINDOWS_MAX, STRICT_FAILURE_LIMITS } from './rate-limit.constants';
import { FailureWindowUtils } from './utils/failure-window.utils';

// The rejected tokens of each client address and kind of token (D97, ClientAddressUtils.failureKeyOf):
// a Runner token or a run token that matches nothing counts. Past TILLERLY_RATE_LIMIT_AUTH_FAILURES within
// TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES, a rejected token of the key is refused 429 rather than with its
// own refusal, until a whole window passes without one. A right token passes whatever its key's
// failures: a token of 256 bits is not guessed, and refusing it would let anyone sharing an address —
// an office's NAT, an IPv6 /64 — keep its owner out. In memory, as the throttler: one instance (D23),
// and a restart forgets. At most FAILURE_WINDOWS_MAX keys are kept.
@Injectable()
export class AuthFailuresService {
  private readonly windows = new Map<string, FailureWindow>();
  private readonly limits: FailureLimits;
  // A password's keys by how strictly they count.
  private readonly limitsBy: Record<FailureStrictness, FailureLimits>;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    private readonly windowOf: FailureWindowUtils,
  ) {
    this.limits = {
      failures: config.rateLimits.authFailures,
      windowMs: config.rateLimits.authWindowMinutes * MINUTE_MS,
      maxWindows: FAILURE_WINDOWS_MAX,
    };
    this.limitsBy = {
      standard: this.limits,
      strict: { ...STRICT_FAILURE_LIMITS, maxWindows: FAILURE_WINDOWS_MAX },
    };
  }

  // A token of this key matched nothing: counted, and the refusal it is answered past the key's
  // failures, null before.
  recordFailure(key: string, at = Date.now()): TooManyAuthFailures | null {
    return this.windowOf.fail(this.windows, key, at, this.limits);
  }

  // A check of a token: its value when the token is right. A check that fails with a rejected token
  // counts as a failure of its key — thrown at once or rejected later alike — and fails still, with
  // TooManyAuthFailures past the limit; any other failure counts nothing and fails as it is.
  async counting<T>(key: string, check: () => Promise<T>): Promise<T> {
    return Promise.resolve()
      .then(check)
      .catch((error: unknown) => {
        throw (
          this.windowOf.failIfRejected(this.windows, key, error, Date.now(), this.limits) ?? error
        );
      });
  }

  // A check of a secret a person chose — a password (D115) —, which unlike a token of 256 bits can be
  // guessed: past the failures of any of its keys (its address, the email it names), every attempt is
  // refused, the right one too, until the window ends, so that a guess learns nothing. Each attempt is
  // counted on every key before it is checked, so that attempts sent at once count each other; one
  // that is no rejected secret — the right one, a database busy — is given back. Each key counts by
  // its strictness: a super admin's email stricter.
  async guarding<T>(guarded: readonly GuardedKey[], check: () => Promise<T>): Promise<T> {
    const keys = guarded.map(({ key, strictness }): LimitedKey => ({
      key,
      limits: this.limitsBy[strictness],
    }));
    assertNoRefusal(this.windowOf.attempt(this.windows, keys, Date.now()));
    return Promise.resolve()
      .then(check)
      .then(
        (value) => {
          this.windowOf.giveBack(this.windows, keys);
          return value;
        },
        (error: unknown) => {
          this.windowOf.giveBackUnlessRejected(this.windows, keys, error);
          throw error;
        },
      );
  }
}

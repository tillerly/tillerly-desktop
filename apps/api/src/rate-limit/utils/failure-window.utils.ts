import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/domain-error';
import type { FailureLimits, FailureWindow, LimitedKey } from '../rate-limit.interface';
import { TooManyAttempts, TooManyAuthFailures } from '../rate-limit.errors';
import { COUNTED_FAILURES } from '../rate-limit.constants';

// The windows of rejected tokens, by key (`<kind>:<address>`): what one more failure makes of a key's,
// the refusal of a failure past the limit, and the bound of the map that holds them. An ended window
// counts as none.
@Injectable()
export class FailureWindowUtils {
  // One more failure of the key, in the map: the key moves to the newest end, room made at the bound.
  record(
    windows: Map<string, FailureWindow>,
    key: string,
    at: number,
    limits: FailureLimits,
  ): void {
    const next = this.afterFailure(windows.get(key), at, limits);
    windows.delete(key);
    this.makeRoom(windows, at, limits);
    windows.set(key, next);
  }

  // One more rejected token of the key: the refusal it is answered when the key was already past its
  // failures (429, in place of the token's own refusal), null before. Counted either way, so that a key
  // that keeps failing stays refused.
  fail(
    windows: Map<string, FailureWindow>,
    key: string,
    at: number,
    limits: FailureLimits,
  ): TooManyAuthFailures | null {
    const refusal = this.refusalOf(windows.get(key), at, limits);
    this.record(windows, key, at, limits);
    return refusal;
  }

  // A failed check counts only when it is a rejected token (COUNTED_FAILURES): a database busy, a bug,
  // is not the caller's, counts nothing and is answered as it is.
  failIfRejected(
    windows: Map<string, FailureWindow>,
    key: string,
    error: unknown,
    at: number,
    limits: FailureLimits,
  ): TooManyAuthFailures | null {
    return error instanceof DomainError && COUNTED_FAILURES.has(error.kind)
      ? this.fail(windows, key, at, limits)
      : null;
  }

  // The refusal of keys of which one is past its failures — every attempt refused until its window
  // ends, the longest wait of them —; null when none is.
  private attemptsRefusal(
    windows: Map<string, FailureWindow>,
    keys: readonly LimitedKey[],
    at: number,
    refusalOf: (waitMs: number) => DomainError,
  ): DomainError | null {
    const waitMs = keys
      .map(({ key, limits }) => ({ window: this.liveAt(windows.get(key), at), limits }))
      .filter(({ window, limits }) => window !== undefined && window.failures >= limits.failures)
      .map(({ window }) => (window?.endsAt ?? at) - at)
      .reduce((longest, wait) => Math.max(longest, wait), 0);
    return waitMs > 0 ? refusalOf(waitMs) : null;
  }

  // An attempt at a guessable secret (a password), counted on every key before its check runs — one
  // synchronous step, so that attempts in flight at once count each other and never all pass the
  // limit together —; the refusal of keys already past it, which counts nothing. Each key is held to
  // its own limits. The refusal names the wait: TooManyAttempts, a password's (D115), unless the caller
  // names its own — the codes sent to an email (TooManyCodesSent).
  attempt(
    windows: Map<string, FailureWindow>,
    keys: readonly LimitedKey[],
    at: number,
    refusalOf: (waitMs: number) => DomainError = (waitMs) => new TooManyAttempts(waitMs),
  ): DomainError | null {
    const refusal = this.attemptsRefusal(windows, keys, at, refusalOf);
    if (refusal === null) {
      keys.forEach(({ key, limits }) => this.record(windows, key, at, limits));
    }
    return refusal;
  }

  // An attempt that turned out no failure — the right secret — is given back on every key.
  giveBack(windows: Map<string, FailureWindow>, keys: readonly LimitedKey[]): void {
    keys.forEach(({ key }) => this.giveBackOne(windows, key));
  }

  // A check that failed counts as a failure only when it is a rejected secret (COUNTED_FAILURES): a
  // database busy, a bug, is given back.
  giveBackUnlessRejected(
    windows: Map<string, FailureWindow>,
    keys: readonly LimitedKey[],
    error: unknown,
  ): void {
    if (!(error instanceof DomainError && COUNTED_FAILURES.has(error.kind))) {
      this.giveBack(windows, keys);
    }
  }

  private giveBackOne(windows: Map<string, FailureWindow>, key: string): void {
    const window = windows.get(key);
    if (window !== undefined) {
      windows.set(key, { failures: Math.max(0, window.failures - 1), endsAt: window.endsAt });
    }
  }

  // The refusal of a key whose live window reached the limit; null otherwise.
  private refusalOf(
    window: FailureWindow | undefined,
    at: number,
    limits: FailureLimits,
  ): TooManyAuthFailures | null {
    return (this.liveAt(window, at)?.failures ?? 0) >= limits.failures
      ? new TooManyAuthFailures()
      : null;
  }

  // The failure that reaches the limit, and each one past it, renews the window from itself: the key's
  // rejected tokens are refused 429 a whole window from the last.
  private afterFailure(
    window: FailureWindow | undefined,
    at: number,
    limits: FailureLimits,
  ): FailureWindow {
    const live = this.liveAt(window, at) ?? { failures: 0, endsAt: at + limits.windowMs };
    const failures = live.failures + 1;
    return {
      failures,
      endsAt: failures >= limits.failures ? at + limits.windowMs : live.endsAt,
    };
  }

  // At the bound only: the ended windows go, then, while still full, those touched longest ago.
  private makeRoom(windows: Map<string, FailureWindow>, at: number, limits: FailureLimits): void {
    if (windows.size < limits.maxWindows) {
      return;
    }
    for (const [key, window] of windows) {
      if (window.endsAt <= at) {
        windows.delete(key);
      }
    }
    Array.from(windows.keys())
      .slice(0, Math.max(0, windows.size - limits.maxWindows + 1))
      .forEach((key) => windows.delete(key));
  }

  private liveAt(window: FailureWindow | undefined, at: number): FailureWindow | undefined {
    return window !== undefined && window.endsAt > at ? window : undefined;
  }
}

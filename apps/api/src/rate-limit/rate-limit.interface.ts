import type { FailureStrictness } from './rate-limit.types';
// The rejected tokens of one key — a kind of token and a client address — (AuthFailuresService): how many in the window, and when it
// ends — renewed from the failure that reaches the limit, so that the address is refused for a whole
// window from then.
export interface FailureWindow {
  failures: number;
  endsAt: number;
}

// The limits of AuthFailuresService, in its units: failures before a key is refused, the window they
// count in, and the most keys it keeps (FAILURE_WINDOWS_MAX).
export interface FailureLimits {
  failures: number;
  windowMs: number;
  maxWindows: number;
}

// A key a password's check is counted under (D115), with the limits it is held to.
export interface LimitedKey {
  key: string;
  limits: FailureLimits;
}

// A key a password's check is counted under, as the caller names it: its strictness picks its limits
// (AuthFailuresService) — a super admin's email is held stricter.
export interface GuardedKey {
  key: string;
  strictness: FailureStrictness;
}

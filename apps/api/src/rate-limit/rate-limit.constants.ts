import { MINUTE_MS } from '../common/common.constants';
import type { DomainErrorKind } from '../common/common.types';
import type { FailureLimits } from './rate-limit.interface';

// The throttlers of the API (D97): every route, and the routes reached before any token or sign-in —
// a Runner's pairing, signing in, an invitation's link (D115) —, which TokenlessRoute marks.
export const THROTTLERS = { requests: 'requests', tokenless: 'tokenless' } as const;

// The window both throttlers count in: TILLERLY_RATE_LIMIT_PER_MINUTE and _PAIRING_PER_MINUTE are per minute.
export const RATE_WINDOW_MS = MINUTE_MS;

export const TOKENLESS_ROUTE = 'rate-limit:tokenless-route';

// What a client past a throttler is answered, 429 TOO_MANY_REQUESTS.
export const RATE_LIMITED_MESSAGE = 'Too many requests: try again in a minute.';

// The tokens whose rejections AuthFailuresService counts, each kind apart (FailureKind).
export const FAILURE_KINDS = {
  runnerToken: 'runner-token',
  runToken: 'run-token',
  platformToken: 'platform-token',
  // A password of a sign-in (D115), counted by address and by the email it named.
  password: 'password',
  // The local secret of a sign-in on a person's machine (D185), counted by address.
  localSecret: 'local-secret',
} as const;

// What the email of a sign-in is counted under, beside its address: `password:account:<email>`.
export const ACCOUNT_KEY = 'account';

// The refusals that are a rejected token: an unknown or revoked one. Any other failure of a check — a
// database busy, a bug — is not the caller's, and counts nothing.
export const COUNTED_FAILURES: ReadonlySet<DomainErrorKind> = new Set(['unauthenticated']);

// The most addresses AuthFailuresService keeps windows for: past it, the ended windows go, then the
// windows touched longest ago, so that addresses that never come back cannot fill the memory.
export const FAILURE_WINDOWS_MAX = 10_000;

// The address of a request that names none (a socket already closed): one address, never a free pass.
export const UNKNOWN_CLIENT = 'unknown';

// A super admin's email: 5 wrong passwords in 30 minutes, where the others have
// TILLERLY_RATE_LIMIT_AUTH_FAILURES within TILLERLY_RATE_LIMIT_AUTH_WINDOW_MINUTES. Their sign-in opens the
// control panel from the internet with a password only.
export const STRICT_FAILURE_LIMITS = { failures: 5, windowMs: 30 * MINUTE_MS } as const;

// The refusal of a code sent past CODE_SEND_LIMITS, which the dashboard's errors bundle says.
export const TOO_MANY_CODES_SENT = 'TOO_MANY_CODES_SENT';

// The codes an email is sent: 3 in 15 minutes (CodeSendsService).
export const CODE_SEND_LIMITS: FailureLimits = {
  failures: 3,
  windowMs: 15 * MINUTE_MS,
  maxWindows: FAILURE_WINDOWS_MAX,
};

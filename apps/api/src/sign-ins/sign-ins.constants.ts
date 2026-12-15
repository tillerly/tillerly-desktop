import { DAY_MS, HOUR_MS, MINUTE_MS } from '../common/common.constants';
import type { FailureStrictness } from '../rate-limit/rate-limit.types';
import type { UserKind } from '../users/users.types';
import type { SignInLife } from './sign-ins.interface';
import type { SignInClient } from './sign-ins.types';
import { RUNNER_NAME_MAX } from '@tillerly/runner/protocol/runners/runners.constants';

// The route a person signs in and out at: /api/sign-in.
export const SIGN_IN_PATH = 'sign-in';

// How long a sign-in lasts (D115), by where it was begun and the kind of its user: a person's
// in a browser 7 days after it was last used, 30 after it began at most; on Tillerly Desktop 30 days
// unused and 90 at most; a super admin's 30 minutes unused and 8 hours at most, since it opens the
// control panel from the internet with a password only. A super admin has no desktop sign-in:
// the control panel is the browser's, and the pair has no row.
export const SIGN_IN_LIVES: readonly SignInLife[] = [
  { kind: 'browser', user: 'person', idleMs: 7 * DAY_MS, maxMs: 30 * DAY_MS },
  { kind: 'browser', user: 'super_admin', idleMs: 30 * MINUTE_MS, maxMs: 8 * HOUR_MS },
  { kind: 'desktop', user: 'person', idleMs: 30 * DAY_MS, maxMs: 90 * DAY_MS },
];

// A sign-in begun in a browser: what a request without Tillerly Desktop's headers begins.
export const BROWSER_SIGN_IN: SignInClient = { kind: 'browser', deviceName: null };

// How strictly the wrong passwords of an email count: a super admin's stricter.
export const FAILURE_STRICTNESS = {
  person: 'standard',
  super_admin: 'strict',
} as const satisfies Record<UserKind, FailureStrictness>;

// A sign-in's last use is written at most once a minute: every request of a page reads it, and a
// minute is nothing against seven days.
export const SIGN_IN_TOUCH_MS = MINUTE_MS;

// The cookie that carries a sign-in's token: with the __Host- prefix online over HTTPS, which the
// browser keeps to this host, on every path, sent over HTTPS only; without it on http://localhost in
// development, where a Secure cookie is not kept by every browser.
export const SIGN_IN_COOKIE_NAMES = {
  plain: 'tillerly_sign_in',
  secure: '__Host-tillerly_sign_in',
} as const;

// An answer carrying a desktop sign-in's token is kept by no cache.
export const NO_STORE = 'no-store';

// The token's hash, as sign_ins.token_hash keeps it.
export const SIGN_IN_HASH_ENCODING = 'base64url';

// The desktop sign-in's headers (D175), the wire between Tillerly Desktop's main process and the
// API: in lower case, as Node reads them. The main process says `Tillerly-Client: desktop/<version>` on
// every request, and `Tillerly-Device-Name` on the routes that begin a sign-in; those answer the
// sign-in's token in `Tillerly-Sign-In-Token`, never in a cookie, and the main process strips that
// header from every answer before the window reads it. The token goes back as `Authorization: Bearer`.
export const DESKTOP_HEADERS = {
  client: 'tillerly-client',
  deviceName: 'tillerly-device-name',
  signInToken: 'tillerly-sign-in-token',
} as const;

// What `Tillerly-Client` says before the application's version (the API reads the version against
// its minimum).
export const DESKTOP_CLIENT_PREFIX = 'desktop/';

// The longest version a `Tillerly-Client` may name.
export const DESKTOP_VERSION_MAX = 50;

// `desktop/<version>`: a version of letters, digits, dots, pluses and dashes, as semver writes one.
export const DESKTOP_CLIENT = new RegExp(
  `^${DESKTOP_CLIENT_PREFIX}[0-9A-Za-z][0-9A-Za-z.+-]{0,${DESKTOP_VERSION_MAX - 1}}$`,
);

// The machine a desktop sign-in is of, as a Runner names its own (RUNNER_NAME_MAX).
export const DEVICE_NAME_MAX = RUNNER_NAME_MAX;

import type { DomainErrorKind, ErrorAnswer, SecretHashEncoding } from './common.types';

// What a failure that is not a refusal answers: a bug, logged with its cause and answered without it.
export const INTERNAL_ERROR: ErrorAnswer = { code: 'INTERNAL', message: 'Internal error' };

// The units of time, in milliseconds: a duration is written in them (`5 * MINUTE_MS`), never as a
// product of literals, so that the API and the Runner read the same number the same way.
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

// The marker of a text cut to a bound (TextUtils.cut): one character, counted in the bound.
export const CUT_MARKER = '…';

// An Authorization header that carries a token (BearerUtils; the local access policy of the API tells
// a Runner's request by it, before Nest reads it).
export const BEARER_SCHEME = 'Bearer';
export const BEARER_HEADER = new RegExp(`^${BEARER_SCHEME}\\s+(\\S+)$`, 'i');

// What each kind of refusal is in HTTP: the exception filter and the MCP endpoint answer the same.
export const DOMAIN_ERROR_STATUS: Record<DomainErrorKind, number> = {
  not_found: 404,
  conflict: 409,
  rejected: 400,
  forbidden: 403,
  unauthenticated: 401,
  too_many: 429,
  busy: 503,
};

// The standard header of how many seconds a client waits before it asks again: past a throttler
// (RateLimitGuard), and refused as busy (a BusyError, DomainExceptionFilter).
export const RETRY_AFTER_HEADER = 'Retry-After';

export const PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

// The random bytes of every secret the API issues (SecretTokenUtils), sent as base64url: a run's
// token, an invitation's, a Runner's token and the secret it asks about its pairing with.
export const SECRET_BYTES = 32;
// The HMAC each of them is kept by, keyed with TILLERLY_TOKEN_KEY (D95).
export const TOKEN_HASH_ALGORITHM = 'sha256';

// A request target Express would read otherwise than its plain text: parseurl hands one holding any of
// these to url.parse, which ends the path at '#' and turns each '\' before it into '/', so the path the
// router matches is not the one the local access policy read. No browser, proxy or Runner sends one.
export const REPARSED_TARGET = /[\t\n\f\r #\u00a0\ufeff]/;

// What the local access policy reads of a request (local-access.ts) — beside the names of the loopback
// a Host may give (LOOPBACK_NAMES, config/local.constants.ts) —: the methods that write, those that
// carry a body, and the fetch metadata of a browser's own request. A request without Sec-Fetch-Site
// does not come from a browser: an agent's MCP client, curl. "none" is a URL the person typed or
// opened from a bookmark.
export const WRITES: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export const WITH_BODY: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH']);
export const BROWSER_SAME_ORIGIN: ReadonlySet<string> = new Set(['same-origin', 'none']);

// Whose X-Forwarded-* headers Express reads behind a proxy (AppConfig.trustProxy, edge.ts): a peer on
// loopback, where the proxy is (D93).
export const TRUSTED_PROXY = 'loopback';

// How a secret is sealed at rest (SecretBoxUtils): AES-256-GCM, "v1:<iv>:<auth tag>:<ciphertext>".
export const SECRET_BOX_ALGORITHM = 'aes-256-gcm';
export const SECRET_BOX_VERSION = 'v1';

// A git remote (D164), in its two forms, each read as its host then its path, the path with no
// `.git` and no slash at its end: a URL with a scheme — a user, a port, then `/` and the path —, and
// the SSH form `user@host:path`, its user optional. A local folder matches neither.
export const GIT_URL_REMOTE =
  /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?\/+(\S+?)(?:\.git)?\/*$/i;
export const GIT_SSH_REMOTE = /^(?:[^@/\s:]+@)?([^/:\s]+):\/*(\S+?)(?:\.git)?\/*$/;
// A host's SSH endpoint, `ssh.` or `altssh.` before a domain of two labels or more: the host it
// serves is what follows. `ssh.example` has no other label, and is a host of its own.
export const SSH_ENDPOINT = /^(?:alt)?ssh\.(?=[^.]+\.[^.]+)/;

// A code of six digits sent by email: a registration's, a password reset's.
export const ONE_TIME_CODE_DIGITS = 6;

// What a code's HMAC is kept as.
export const ONE_TIME_CODE_HASH_ENCODING: SecretHashEncoding = 'hex';

// How long a code is valid.
export const ONE_TIME_CODE_TTL_MS = 15 * MINUTE_MS;

// How many codes a registration or a reset takes, each counted before it is checked, in one statement
// that locks its row, so that codes typed at once count each other: a fifth wrong one leaves it spent,
// deleted at once, and the person asks again.
export const ONE_TIME_CODE_TRIES = 5;

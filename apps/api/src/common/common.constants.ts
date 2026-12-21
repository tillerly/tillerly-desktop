import type { DomainErrorKind, ErrorAnswer } from './common.types';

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

// The null character (U+0000), which PostgreSQL stores in no text and no jsonb: a request holding one
// is refused at the edge, in two places. Its target, which carries it as `%00`, is read at the door by
// nullCharacterMiddleware, before the body parser and every guard; its JSON body, which carries it as
// `\u0000` and body-parser reads back into the character, by NullCharacterInterceptor, once the guards
// and the rate limits let the caller in, before the route's pipe.
export const NULL_CHARACTER = '\u0000';
export const NULL_CHARACTER_IN_TARGET = /%00/i;
export const NULL_CHARACTER_REFUSED =
  'A null character (U+0000) is refused: the service stores no text that holds one.';

// What a body the parser refused is answered, by body-parser's type of failure: words of ours, never
// its message, which quotes the body (`Unexpected token 's', "{"name": secret…" is not valid JSON`).
export const BODY_REFUSALS: Readonly<Record<string, string>> = {
  'entity.parse.failed': 'The body is not JSON.',
  'entity.too.large': 'The body is too large.',
};
export const BODY_UNREADABLE = 'The body could not be read.';

// What a path where the API has no route answers, under the prefix (Nest) and outside it
// (outsideRoutesMiddleware) alike.
export const ROUTE_NOT_FOUND = 'ROUTE_NOT_FOUND';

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
// the SSH form `user@host:path`, its user optional. A local folder matches neither. The path starts
// at no slash, and the slashes at its end are read from the first of them: each run of slashes is
// read once, or a remote of 2,048 characters, all slashes, holds the process for seconds.
export const GIT_URL_REMOTE =
  /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?\/+([^/\s]\S*?)(?:\.git)?(?<!\/)\/*$/i;
export const GIT_SSH_REMOTE = /^(?:[^@/\s:]+@)?([^/:\s]+):\/*([^/\s]\S*?)(?:\.git)?(?<!\/)\/*$/;
// The slashes a URL typed on a card may end with, which no path is joined after (D166), read from
// the first of them: a URL's length has no bound.
export const TRAILING_SLASHES = /(?<!\/)\/+$/;
// A host's SSH endpoint, `ssh.` or `altssh.` before a domain of two labels or more: the host it
// serves is what follows. `ssh.example` has no other label, and is a host of its own.
export const SSH_ENDPOINT = /^(?:alt)?ssh\.(?=[^.]+\.[^.]+)/;

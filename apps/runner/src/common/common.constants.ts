import type { ErrorAnswer } from './common.interface';

// What a failure that is not a refusal answers: a bug, logged with its cause and answered without it.
export const INTERNAL_ERROR: ErrorAnswer = { code: 'INTERNAL', message: 'Internal error' };

// The units of time, in milliseconds: a duration is written in them (`5 * MINUTE_MS`), never as a
// product of literals, so that the API and the Runner read the same number the same way.
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

// The failure of a reading that means the file or the folder is not there (FileFailureUtils): the
// only one read as an absence. Any other — a file or a folder it may not read (`chmod 000`,
// `chmod 111`) — is thrown, never read as none: a check built on "none" would pass.
export const FILE_ABSENT_CODES: readonly string[] = ['ENOENT'];

// The marker of a text cut to a bound (TextUtils.cut): one character, counted in the bound.
export const CUT_MARKER = '…';

// An Authorization header that carries a token (BearerUtils; the local access policy of the API tells
// a Runner's request by it, before Nest reads it).
export const BEARER_SCHEME = 'Bearer';
export const BEARER_HEADER = new RegExp(`^${BEARER_SCHEME}\\s+(\\S+)$`, 'i');

// A command the service runs gives up after this long, unless its caller says otherwise.
export const EXEC_TIMEOUT_MS = 30_000;
export const EXEC_MAX_BUFFER = 10 * 1024 * 1024;

// How long a stopped process group has between SIGTERM and SIGKILL.
export const KILL_GRACE_MS = 10_000;
// How long, once a process exited, its output may still arrive: a process it left behind can hold
// its pipes open for ever, so they are closed after this.
export const CLOSE_GRACE_MS = 2_000;

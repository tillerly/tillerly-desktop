// The units of time the protocol's bounds are written in, in milliseconds (`5 * MINUTE_MS`).
export const SECOND_MS = 1000;
export const MINUTE_MS = 60 * SECOND_MS;

// The largest JSON body the control plane reads, in bytes, on the Runner's routes and on /mcp: a listing
// of a member's folder by their Runner is the largest one. The Runner's relay reads a
// session's call up to it (D94), and cuts its listing of its worktrees to half of it.
export const JSON_BODY_MAX_BYTES = 1_000_000;

// The shape of an id that names a folder of the Runner's machine — a run's, a plan's, a project's
// (D176): lower-case letters, digits, `_` and `-`, 1 to 64 characters, never a dot nor a slash,
// so that a control plane cannot name `..` or a path. The API's ids (cuid) and the fixtures' `run-1`
// are of it; an API moving to another id of these characters keeps it.
export const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;

// What zod says of a value that is not of ID_PATTERN: the Runner's reading of a job tells it apart
// from a field it cannot read (JobReadingUtils).
export const ID_REFUSED = 'not an id of ID_PATTERN';

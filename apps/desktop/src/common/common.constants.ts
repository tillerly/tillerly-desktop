// The failure of a reading that means the file or the folder is not there (FileFailureUtils): the
// only one read as an absence. Any other — a file or a folder it may not read (`chmod 000`,
// `chmod 111`) — is thrown, never read as none: a check built on "none" would pass.
export const FILE_ABSENT_CODES: readonly string[] = ['ENOENT'];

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

// What Nest says of its own start — its modules loaded one by one —, which a terminal does not show:
// the application's own lines are what is read there.
export const NEST_START_CONTEXTS: ReadonlySet<string> = new Set(['NestFactory', 'InstanceLoader']);

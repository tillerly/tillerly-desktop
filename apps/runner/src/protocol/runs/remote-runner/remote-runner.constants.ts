import { MINUTE_MS } from '../../common/common.constants';

// The protocol between the API and the Runner process: the Runner opens GET /api/runner/events, a
// stream of Server-Sent Events on which the API pushes jobs and cancels, and sends everything else as
// JSON POSTs under /api/runner.

// Where the API answers: every route under /API_PREFIX but the workflow MCP server, at /MCP_PATH
// outside it (main.ts) — the Runners relay their sessions' calls to it (D94).
export const API_PREFIX = 'api';
export const MCP_PATH = 'mcp';

// The header a Runner's relay sends a session's run token in, to /MCP_PATH: its own token is its
// Authorization, as on its other routes, and the API takes a run token only with its Runner's (D94).
export const RUN_TOKEN_HEADER = 'x-run-token';

// A Runner's routes, under /API_PREFIX/RUNNER_PATH: the API's controllers declare them, the local
// access policy tells them apart, and the Runner's client calls them — one statement of each.
export const RUNNER_PATH = 'runner';
export const RUNNER_ROUTES = {
  events: 'events',
  configuration: 'configuration',
  hello: 'hello',
  harnesses: 'harnesses',
  usage: 'usage',
  scan: 'scan',
  worktrees: 'worktrees',
  // The Runner app's stream of what waits for the member (D158), with the Runner's token.
  notifications: 'notifications',
  // The member's mutes of those notifications, read and written by the app (D161).
  notificationMutes: 'notification-mutes',
  // Before it has a token: it asks to be paired, then whether its member approved it (D75).
  pairings: 'pairings',
  claim: 'claim',
  // What it reports of a run: RUNNER_ROUTES.runs/<run id>/<one of RUN_REPORTS>.
  runs: 'runs',
} as const;
export const RUN_REPORTS = {
  accepted: 'accepted',
  logs: 'logs',
  init: 'init',
  result: 'result',
  // A Permission request of the run (D154), through the outbox like the others.
  permissions: 'permission-requests',
} as const;

// The events the API pushes, by their SSE name: a job, a run to stop, and what the dashboard asks of
// the Runner now — check its harnesses, read the plan usage, list its repositories folder,
// list its worktrees again or delete one.
export const RUNNER_EVENTS = {
  job: 'job',
  cancel: 'cancel',
  check: 'check',
  usage: 'usage',
  scan: 'scan',
  worktrees: 'worktrees',
  removeWorktree: 'remove-worktree',
  // The member's answer to a Permission request (D154), sent again at the hello.
  permissionAnswered: 'permission-answered',
} as const;

// The version of the channel between the Runner and the API (D117, D137): raised only when the hello,
// the stream, the authentication or the routes change so that a Runner of the version before cannot
// even be told what it cannot do. Everything else of this protocol changes by addition only (D137):
// a field is added optional with a default for the Runner, never removed nor made required while
// a Runner the API accepts reads it, and a value a Runner does not know is refused by it explicitly
// (not_started), never a failed parse — held by the API's compatibility spec against the published
// tags. The Runner sends it in its hello; the API accepts it and the one before, and refuses an older
// Runner RUNNER_TOO_OLD. A Runner older than 8f-1 sends none: it speaks version 0. Version 2 is D137's.
export const RUNNER_PROTOCOL_VERSION = 2;

// The longest capability a Runner may name in its hello, and how many it may name (D137).
export const RUNNER_CAPABILITY_MAX = 64;
export const RUNNER_CAPABILITIES_MAX = 50;

// The longest package version a Runner may send in its hello (0.1.0, 1.12.0-rc.3).
export const RUNNER_VERSION_MAX = 50;

// The API writes a comment on the stream this often, so that a silent stream means a dead one.
export const RUNNER_KEEPALIVE_MS = 15_000;

// A Runner that hears nothing for this long (three keep-alives) drops the stream and connects again.
export const RUNNER_SILENCE_MS = 3 * RUNNER_KEEPALIVE_MS;

// When the Runner's stream closes while the API lives, how long the runs it held wait for it to
// connect again before they end: a dropped stream is not a stopped Runner, which keeps running their
// harnesses and keeps their reports. Online, a member's network drops for longer than a restart lasts.
// Well over what a Runner takes to notice a dead stream (RUNNER_SILENCE_MS) and to try again (its
// RECONNECT_DELAYS_MS): checked by a test of the API (remote-runner-timings.spec.ts).
export const RUNNER_RECONNECT_TOLERANCE_MS = 2 * MINUTE_MS;

// The lines of one POST of a run's log: the API refuses more (runnerLogsBodySchema), and the Runner
// sends a batch also when it reaches RUNNER_LOG_BATCH_BYTES.
export const RUNNER_LOG_BATCH_LINES = 200;

// The size of one POST of a run's log as JSON, at most RUNNER_LOG_BATCH_LINES lines: well under the
// JSON bodies the API reads (JSON_BODY_MAX_BYTES; checked by remote-runner-timings.spec.ts).
export const RUNNER_LOG_BATCH_BYTES = 64_000;

// A longer message of a log line is cut, with an ellipsis, before it is sent: one line, escaped as
// JSON, stays well under a body. The harness adapter already cuts a tool's detail shorter
// (DETAIL_LENGTH, apps/runner).
export const RUNNER_LINE_MAX_CHARS = 8_000;

// A host a job names for its sandbox's network (D87): labels of letters, digits and `-`, joined by
// dots, the first one `*` for every subdomain — nothing a sandbox would read otherwise.
export const SANDBOX_HOST =
  /^(?:\*\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i;
export const SANDBOX_HOST_RULE = 'a host name, *. first for every name below it';

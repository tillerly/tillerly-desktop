import type { BrowserFacts, PostAnswer } from './control-plane.interface';

// The status of a request refused for how often its address asked or failed (the API's rate limits).
export const TOO_MANY_REQUESTS_STATUS = 429;

// The refusals of its asking that end a Runner's pairing: it asks for a new one, with a new code.
// Any other failure — the API failing, restarting or away, an answer it cannot read — is waited out
// with the same pairing, whose code the member may be entering.
export const PAIRING_ENDING_REFUSALS: ReadonlySet<string> = new Set(['PAIRING_EXPIRED']);

// What a Runner started by its service says when it has no credentials — never paired, or revoked —,
// and ends: under the service nobody reads a code nor opens a browser.
export const NOT_PAIRED_UNDER_SERVICE =
  'Not paired, and started by its service, where nobody can approve a code: Tillerly Desktop pairs it';

// A report the API could not take (it is restarting, or failed) is sent again after this long, while
// the stream stays open.
export const REPORT_RETRY_MS = 1_000;

// What the answer to a report means, the first that holds: taken; the API follows no such run (the
// Runner stops it and forgets it); too many requests from this address (D97: sent again, never
// dropped, so a run's result survives a rate limit); refused as malformed (dropped, and logged);
// anything else is sent again.
export const POST_ANSWERS: readonly PostAnswer[] = [
  { holds: (status) => status >= 200 && status < 300, outcome: 'delivered' },
  { holds: (status) => status === 404, outcome: 'unknown_run' },
  { holds: (status) => status === TOO_MANY_REQUESTS_STATUS, outcome: 'failed' },
  { holds: (status) => status >= 400 && status < 500, outcome: 'rejected' },
];

// The null character (U+0000), which the API refuses in any text, as PostgreSQL stores it in none: the
// Runner takes it out of every text it sends (ControlPlaneBodyUtils) — a line a command printed may hold
// one —, so that a report is never refused for it, and dropped.
export const NULL_CHARACTER = '\u0000';

// A request of the Runner to the API that has no answer after this long fails, and is sent again as
// any failure is: a report, a hello, its configuration, a request of its pairing. The stream of events is the one request
// without, open until either side closes it.
export const RUNNER_REQUEST_TIMEOUT_MS = 30_000;

// The journal is written at most this often while reports come in, and once more when the Runner
// stops: a crash loses at most this much of them.
export const RUNNER_JOURNAL_WRITE_MS = 500;

// The command that opens a link in the member's browser, by platform (D77: macOS and Linux;
// Windows later). Run without a shell, the link its one argument.
export const BROWSER_COMMANDS: Readonly<Partial<Record<NodeJS.Platform, string>>> = {
  darwin: 'open',
  linux: 'xdg-open',
};

// The variables a desktop's opener needs, and nothing else of the Runner's environment: where the
// commands are, whose session it is, the display and its bus.
export const BROWSER_ENVIRONMENT: readonly string[] = [
  'PATH',
  'HOME',
  'USER',
  'LANG',
  'BROWSER',
  'DISPLAY',
  'WAYLAND_DISPLAY',
  'XAUTHORITY',
  'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
];

// The variables that say a Linux session has a desktop.
export const DISPLAY_VARIABLES: readonly string[] = ['DISPLAY', 'WAYLAND_DISPLAY'];

// When the Runner opens the browser on its pairing's link (D77): every rule holds. It prints the
// link whatever they say.
export const BROWSER_OPENS_WHEN: readonly ((facts: BrowserFacts) => boolean)[] = [
  (facts) => facts.browser,
  (facts) => facts.interactive,
  (facts) => Object.hasOwn(BROWSER_COMMANDS, facts.platform),
  (facts) => facts.platform !== 'linux' || facts.display,
  // The link is the control plane's: only a web page is opened, never another scheme.
  (facts) => ['http:', 'https:'].includes(new URL(facts.link).protocol),
];

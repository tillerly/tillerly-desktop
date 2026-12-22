import {
  APPIMAGE_VARIABLE,
  SERVICE_ENVIRONMENT,
  SERVICE_MANAGER_ENVIRONMENT,
} from '../service/service.constants';
import type { DesktopStartPhase, DesktopUpdate, DesktopUpdatePhase } from '../bridge/bridge.types';
import { serviceCommandSchema } from '../service/service.validators';
import type { RunnerServiceRequest } from './runner-app.interface';
import type {
  AppBusy,
  AppPhase,
  AppWindow,
  ConfirmedAction,
  OfferedAction,
  PauseAction,
  PairingEnd,
  TrayIcon,
  UpdateStep,
} from './runner-app.types';

// What the application's login agent passes it, so that it opens no window (D157).
export const APP_LOGIN_FLAG = '--login';

// What the head of each of its login files says, a comment of their kind.
export const LOGIN_FILES_WRITTEN = 'Written by Tillerly Desktop at each of its starts.';

// The variables Tillerly Desktop reads of its environment at its start (main.ts).
export const APP_VARIABLES = {
  // The Runner the end-to-end tests stand in (e2e/vendors/fake-runner.mts), by the Node that runs it
  // and its script: run for the pairing and the services' commands instead of the bundle's Runner and
  // the services of the machine. Honoured only by an application not installed (TestRunnerUtils).
  testRunnerNode: 'TILLERLY_TEST_RUNNER_NODE',
  testRunnerScript: 'TILLERLY_TEST_RUNNER_SCRIPT',
  // In development (D180): the dashboard's Vite server, which the application's scheme asks for
  // every path but /api.
  dashboardServer: 'TILLERLY_DASHBOARD_SERVER',
} as const;

// What the commands the app runs — the Runner's, npm's — get of its environment, built, never inherited
// whole: what launchctl and systemctl need, what a service records (where
// Node and the harness are, the language, the network's authority), a temporary folder and the shell,
// and the proxies npm and the pairing go through. Beside them, the data directory, and a save's values.
// The AppImage's path too, which service install runs the Runner by on Linux.
export const CHILD_VARIABLES: ReadonlySet<string> = new Set(
  SERVICE_MANAGER_ENVIRONMENT.concat(SERVICE_ENVIRONMENT, [
    APPIMAGE_VARIABLE,
    'TMPDIR',
    'SHELL',
    'HTTPS_PROXY',
    'HTTP_PROXY',
    'NO_PROXY',
    'https_proxy',
    'http_proxy',
    'no_proxy',
  ]),
);

// Where the application's files are, from its main process in the folder of its bundles
// (bundle/desktop/main.js, D200): its two preloads and the release's control plane beside it, a Machine
// confirmation's window (bundle/window), the dashboard built into it (bundle/dashboard, D180), its icons
// (bundle/assets). The Runner it pairs is the services' (SERVICE_SCRIPTS.runner).
export const APP_BUNDLE = {
  preload: 'preload.js',
  dashboardPreload: 'dashboard-preload.js',
  release: 'release.json',
  window: '../window/index.html',
  dashboard: '../dashboard',
  assets: '../assets',
} as const;

// The commands of the Runner the end-to-end tests stand in (CommandServiceCommands): its services'
// commands and their options, as the Runner's command had them.
export const TEST_RUNNER_COMMANDS = {
  service: 'service',
  api: 'api',
  status: 'status',
  json: '--json',
  set: '--set',
  unset: '--unset',
} as const;

// The main process in the folder of the bundles, which the login agent and the launchers start.
export const DESKTOP_MAIN = 'desktop/main.js';

// What the app keeps on the machine (<dataDir>/runner): the control plane it pairs with.
export const APP_SETTINGS_FILE = 'runner/app.json';
// Electron's own folder (its userData: the lock of the one instance, its caches), in the data folder.
export const APP_ELECTRON_DIR = 'runner/electron';

// How long the app waits before it opens the stream of notifications again (D158): closed, refused —
// not paired yet, revoked, paired again —, or the control plane out of reach.
export const NOTIFICATIONS_RETRY_MS = 10_000;

// A request of the mutes with no answer after this long fails, as the Runner's to the API do: they run
// one at a time, and one that hung — the machine asleep, a connection half open — would hold the next.
export const MUTES_TIMEOUT_MS = 30_000;

// Tillerly Desktop's update as a state machine: each phase, and where each step
// takes it — a step not listed leaves it where it is. A newer version shows again from none and after
// a failure; a download starts only from available or failed, which the person asked for, and
// ends ready or failed; ready waits for Restart to update. A check that fails says nothing: only a
// download's failure is one.
export const UPDATE_TRANSITIONS: Readonly<
  Record<DesktopUpdatePhase, Readonly<Partial<Record<UpdateStep, DesktopUpdatePhase>>>>
> = {
  none: { available: 'available' },
  available: { available: 'available', download: 'downloading' },
  downloading: { progress: 'downloading', downloaded: 'ready', failed: 'failed' },
  ready: {},
  failed: { available: 'available', download: 'downloading' },
};

// No update: the state before the feed answers, and while nothing is newer.
export const NO_UPDATE: DesktopUpdate = { phase: 'none', version: null, percent: null };

// What This machine's state bar and the menu offer of an update, by its phase.
export const UPDATE_OFFERED: Readonly<Record<DesktopUpdatePhase, readonly OfferedAction[]>> = {
  none: [],
  available: ['download_update'],
  downloading: [],
  ready: ['restart_to_update'],
  failed: ['retry_update'],
};

// How often it asks the service how it is, besides after each command and each time the Runner comes
// or goes on its socket; how often it asks its feed for a newer version; how long it waits
// before it opens the socket again.
export const SERVICE_READ_EVERY_MS = 60_000;
export const UPDATE_READ_EVERY_MS = 24 * 60 * 60_000;
export const SOCKET_RETRY_MS = 1_000;
// The lines of a command's output kept to say why it failed.
export const SAID_LINES = 6;

// Where the Intel build, running under Rosetta on Apple silicon, sends the person for the Apple
// silicon one (D233): the latest release of the feed it updates from (package-config.mjs, UPDATE_FEED).
export const APPLE_SILICON_RELEASES_URL =
  'https://github.com/tillerly/tillerly-desktop/releases/latest';

// The verbs of the Runner's service (service.validators.ts), read from its own schema.
export const SERVICE_VERBS = serviceCommandSchema.enum;

// What the control socket answers a write it took (D160).
export const WRITE_TAKEN = 204;

// The phases of a machine that must be paired first, with another's control plane.
export const WAITS_FOR_PAIRING: ReadonlySet<AppPhase> = new Set([
  'not_paired',
  'revoked',
  'pairing',
]);

// The tray's mark of each phase.
export const ICON_OF: Readonly<Record<AppPhase, TrayIcon>> = {
  online: 'online',
  connecting: 'connecting',
  offline: 'problem',
  not_paired: 'problem',
  revoked: 'problem',
  stopped: 'stopped',
  starting: 'connecting',
  stopping: 'connecting',
  restarting: 'connecting',
  saving: 'connecting',
  pairing: 'problem',
  unpairing: 'connecting',
  getting_ready: 'connecting',
  repairing: 'connecting',
  failed: 'problem',
};

// The Runner's own actions each phase offers: Stop and Restart while it runs or tries, Start
// once stopped, nothing while a command runs or the machine is not paired (its window pairs it).
export const OFFERED: Readonly<Record<AppPhase, readonly OfferedAction[]>> = {
  online: ['stop', 'restart'],
  connecting: ['stop', 'restart'],
  offline: ['stop', 'restart'],
  not_paired: [],
  revoked: [],
  stopped: ['start'],
  starting: [],
  stopping: [],
  restarting: [],
  saving: [],
  pairing: [],
  unpairing: [],
  getting_ready: [],
  repairing: [],
  failed: ['try_again', 'show_logs'],
};

// The actions of a Runner to run, offered only where the control plane is another's: with this machine's
// own API the application runs it, and repairs it (D205).
export const RUNNER_ACTIONS: ReadonlySet<OfferedAction> = new Set(['start', 'stop', 'restart']);

// What each phase is said as with this machine's own API (D205): its Runner is a part of Tillerly, so
// not paired, stopped, starting or out of reach are all the machine getting ready.
export const PHASE_HERE: Readonly<Record<AppPhase, AppPhase>> = {
  online: 'online',
  connecting: 'getting_ready',
  offline: 'getting_ready',
  not_paired: 'getting_ready',
  revoked: 'getting_ready',
  stopped: 'getting_ready',
  starting: 'getting_ready',
  stopping: 'getting_ready',
  restarting: 'getting_ready',
  saving: 'saving',
  pairing: 'getting_ready',
  unpairing: 'getting_ready',
  getting_ready: 'getting_ready',
  repairing: 'repairing',
  failed: 'failed',
};

// The same once a silent Runner is being repaired (D205): what was getting ready is getting ready again.
export const PHASE_REPAIRING: Readonly<Record<AppPhase, AppPhase>> = {
  online: 'online',
  connecting: 'repairing',
  offline: 'repairing',
  not_paired: 'repairing',
  revoked: 'repairing',
  stopped: 'repairing',
  starting: 'repairing',
  stopping: 'repairing',
  restarting: 'repairing',
  saving: 'saving',
  pairing: 'repairing',
  unpairing: 'repairing',
  getting_ready: 'repairing',
  repairing: 'repairing',
  failed: 'failed',
};

// What the menu offers of the person's sessions (D204), by whether they are paused, read from the API:
// nothing while that is not known.
export const PAUSE_OFFERED: Readonly<Record<`${boolean | null}`, readonly PauseAction[]>> = {
  true: ['resume'],
  false: ['pause'],
  null: [],
};

// Whether a phase may be updated from: not while a command of the app runs.
export const UPDATABLE: Readonly<Record<AppPhase, boolean>> = {
  online: true,
  connecting: true,
  offline: true,
  not_paired: true,
  revoked: true,
  stopped: true,
  starting: false,
  stopping: false,
  restarting: false,
  saving: false,
  pairing: false,
  unpairing: false,
  getting_ready: true,
  repairing: true,
  failed: true,
};

// The actions asked first only while sessions run, and Pair again… always: it forgets the
// pairing.
export const ASKED_ALWAYS: Readonly<Record<ConfirmedAction, boolean>> = {
  stop: false,
  stop_now: false,
  restart: false,
  update: false,
  pair_again: true,
};

// The Runner's service as the application drives it (D200): started when installed, else installed
// (a Runner paired whose service is not); stopped, restarted, installed after a pairing; and written
// again with the variables it records — the application's own after an update.
export const SERVICE_REQUESTS = {
  start: { command: SERVICE_VERBS.start, set: [], unset: [] },
  install: { command: SERVICE_VERBS.install, set: [], unset: [] },
  stop: { command: SERVICE_VERBS.stop, set: [], unset: [] },
  restart: { command: SERVICE_VERBS.restart, set: [], unset: [] },
  rewrite: { command: SERVICE_VERBS.env, set: [], unset: [] },
} as const satisfies Readonly<Record<string, RunnerServiceRequest>>;
export const START_REQUESTS: Readonly<Record<`${boolean}`, RunnerServiceRequest>> = {
  true: SERVICE_REQUESTS.start,
  false: SERVICE_REQUESTS.install,
};

// The Runner app at its member's login: a launchd agent of its own on macOS — not Electron's
// login item, which registers Electron's binary without the app's script —, an autostart entry on
// Linux; started with --login, it opens no window.
export const LOGIN_AGENT_LABEL = 'tillerly.runner-app';
export const LOGIN_AGENT_FILE = 'Library/LaunchAgents/tillerly.runner-app.plist';
export const AUTOSTART_FILE = '.config/autostart/tillerly-runner-app.desktop';

// Where the app is found again after Quit: Spotlight and Launchpad on macOS, the applications'
// menu on Linux. Files made on the machine: no quarantine, no signing.
export const MAC_LAUNCHER = 'Applications/Tillerly Runner.app';
export const MAC_LAUNCHER_EXECUTABLE = 'tillerly-runner-app';
export const MAC_LAUNCHER_ID = 'tillerly.runner-app.launcher';
export const LINUX_LAUNCHER_FILE = '.local/share/applications/tillerly-runner.desktop';
// The helm (D140), in the bundle's assets: the launcher's icon.
export const APP_ICONS = { icns: 'icon.icns', png: 'icon.png' } as const;
// A file the login agent and the launchers are written as: a script runs, the others are read.
export const SCRIPT_MODE = 0o755;
export const READ_MODE = 0o644;

// Tillerly Desktop installed: at login Electron's own login item on macOS, its binary the
// application's; on Linux an autostart entry and an entry of the applications' menu running the
// AppImage, the latter taking tillerly:// links, its icon copied beside the user's icons —
// the AppImage's own folder moves at each of its starts. One name for both entries, Electron's
// `desktopName`, which its default handler of the scheme names.
export const APPIMAGE_DESKTOP_NAME = 'tillerly.desktop';
export const APPIMAGE_AUTOSTART_FILE = `.config/autostart/${APPIMAGE_DESKTOP_NAME}`;
export const APPIMAGE_LAUNCHER_FILE = `.local/share/applications/${APPIMAGE_DESKTOP_NAME}`;
export const APPIMAGE_ICON_FILE = '.local/share/icons/hicolor/512x512/apps/tillerly.png';
export const APPIMAGE_ICON_NAME = 'tillerly';

// The DI tokens of the Runner app: what it was started with and in, and its login items, one per
// platform.
export const APP_OPTIONS = Symbol('APP_OPTIONS');
export const APP_ENVIRONMENT = Symbol('APP_ENVIRONMENT');
export const LOGIN_ITEMS_LIST = Symbol('LOGIN_ITEMS_LIST');
// Where the dashboard built into the application is (bundle/dashboard), and the file the release's
// build names its control plane in (bundle/desktop/release.json), D180.
export const DASHBOARD_ROOT = Symbol('DASHBOARD_ROOT');
export const RELEASE_FILE = Symbol('RELEASE_FILE');

// The size of a Machine confirmation's window, and the least it may be made.
export const WINDOW_SIZE = { width: 680, height: 560, minWidth: 520, minHeight: 420 } as const;
// The dashboard's window (D180): a laptop's screen, and the least the dashboard's narrow layout
// reads at.
export const DASHBOARD_WINDOW_SIZE = {
  width: 1280,
  height: 800,
  minWidth: 800,
  minHeight: 600,
} as const;

// The phase once a pairing ended, while the Runner the app paired with stops: Starting… at once when
// it was paired — the service is installed next, with no state between the two —, else still Pairing…
// until it is stopped.
export const PHASE_AFTER_PAIRING: Readonly<Record<PairingEnd, AppBusy>> = {
  paired: 'starting',
  cancelled: 'pairing',
  ended: 'pairing',
};

// The scheme the application handles (D180): the hosted hand-off page gives it the links of a mail
// or a chat — https://<public origin>/join#… and /password#… — as tillerly://join#… and
// tillerly://password#…; each opens its page of the dashboard, never acts. The token stays in the
// fragment.
export const OUTSIDE_LINK_SCHEME = 'tillerly';
export const OUTSIDE_LINK_PREFIX = `${OUTSIDE_LINK_SCHEME}://`;
// The longest link it reads: a page and a token.
export const OUTSIDE_LINK_MAX = 2048;
// The dashboard's root: where a link that names no page, and Open Tillerly from a page a link opened,
// take its window.
export const DASHBOARD_HOME = '/';

// The pages a link may open, by the link's host: the dashboard's path of each.
export const OUTSIDE_PAGES: Readonly<Record<string, string>> = {
  join: '/join',
  password: '/password',
};

// The application's two windows (D180), by name: a window's calls are answered to it alone.
export const WINDOWS = {
  dashboard: 'dashboard',
  confirmation: 'confirmation',
} as const satisfies Readonly<Record<string, AppWindow>>;

// The application's name (D180): Electron's app name, which names its keychain item (Tillerly Safe
// Storage, D180).
export const APP_NAME = 'Tillerly';

// Whether Open Tillerly opens the dashboard's window though no control plane is known yet: this
// machine's API starting or failed, which its window says.
export const START_OPENS_TILLERLY: Readonly<Record<DesktopStartPhase, boolean>> = {
  reading: true,
  installing: true,
  starting: true,
  ready: false,
  failed: true,
  sign_in_refused: true,
  waiting_keychain: true,
};

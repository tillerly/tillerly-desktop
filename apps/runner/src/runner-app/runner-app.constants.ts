import {
  APPIMAGE_VARIABLE,
  SERVICE_ENVIRONMENT,
  SERVICE_MANAGER_ENVIRONMENT,
} from '../service/service.constants';
import type {
  DesktopStartPhase,
  DesktopUpdate,
  DesktopUpdatePhase,
} from '../protocol/desktop/bridge/bridge.types';
import { serviceCommandSchema } from '../service/service.validators';
import type {
  AppBusy,
  AppPhase,
  AppScreen,
  AppWindow,
  ConfirmedAction,
  DashboardPage,
  OfferedAction,
  PairingEnd,
  TrayIcon,
  UpdateStep,
} from './runner-app.types';

// The Runner app (D157): the first argument of tillerly-runner that starts it, the one that removes it
// from login, and the one its login agent passes so that it opens no window.
export const APP_COMMAND = 'app' as const;
export const APP_UNINSTALL = 'uninstall' as const;
export const APP_LOGIN_FLAG = '--login';

// What tillerly-runner app gives the Electron process it starts: the Runner it drives — the Node that
// ran the command and its real path.
export const APP_VARIABLES = {
  node: 'TILLERLY_RUNNER_NODE',
  script: 'TILLERLY_RUNNER_SCRIPT',
  // In development (D180): the dashboard's Vite server, which the application's scheme asks for
  // every path but /api.
  dashboardServer: 'TILLERLY_DASHBOARD_SERVER',
} as const;

// What the Electron process is never given of the terminal's environment: an Electron that runs it —
// an editor's terminal, an extension's process — sets ELECTRON_RUN_AS_NODE, and Electron would run the
// app's main process as plain Node, with no app to start.
export const APP_DROPPED_VARIABLES: ReadonlySet<string> = new Set(['ELECTRON_RUN_AS_NODE']);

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

// Where the app's files are, beside the Runner's command in its bundle (bundle/main.js): its main
// process (bundle/app/main.js, its two preloads and the release's control plane beside it), This
// machine's window (bundle/window), the dashboard built into it (bundle/dashboard, D180), its icons
// (bundle/assets).
export const APP_BUNDLE = {
  main: 'app/main.js',
  preload: 'preload.js',
  dashboardPreload: 'dashboard-preload.js',
  release: 'release.json',
  window: '../window/index.html',
  dashboard: '../dashboard',
  assets: '../assets',
} as const;

// What the app keeps on the machine (<dataDir>/runner): the control plane it pairs with, and
// its log.
export const APP_SETTINGS_FILE = 'runner/app.json';
export const APP_LOG_FILE = 'runner/app.log';
// Electron's own folder (its userData: the lock of the one instance, its caches), in the data folder.
export const APP_ELECTRON_DIR = 'runner/electron';

// How long the app waits before it opens the stream of notifications again (D158): closed, refused —
// not paired yet, revoked, paired again —, or the control plane out of reach.
export const NOTIFICATIONS_RETRY_MS = 10_000;

// The variables the window never sets (settableNameSchema): those that change how Node, npm, Electron
// or the system's loader run the commands the values are given to.
export const UNSETTABLE_VARIABLES =
  /^(NODE_OPTIONS|NODE_PATH|NPM_CONFIG_\w*|npm_config_\w*|ELECTRON_\w*|LD_\w*|DYLD_\w*)$/;

// The longest value of a variable the window takes.
export const RUNNER_VALUE_MAX = 4096;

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
// How long a command of the service may take (stop waits for the Runner to end).
export const SERVICE_COMMAND_TIMEOUT_MS = 60_000;
// The lines of a command's output kept to say why it failed.
export const SAID_LINES = 6;

// The Runner's own command as the app runs it, and as a member would type it (the command to copy
// when it fails).
export const SERVICE_ARGUMENT = 'service';
// The verbs of the Runner's service (service.validators.ts), read from its own schema.
export const SERVICE_VERBS = serviceCommandSchema.enum;

// What the control socket answers a write it took (D160).
export const WRITE_TAKEN = 204;

// What each phase shows in the window, and the tray's mark of it.
export const SCREEN_OF: Readonly<Record<AppPhase, AppScreen>> = {
  online: 'settings',
  connecting: 'settings',
  offline: 'settings',
  not_paired: 'pairing',
  revoked: 'pairing',
  stopped: 'settings',
  starting: 'settings',
  stopping: 'settings',
  restarting: 'settings',
  saving: 'settings',
  pairing: 'pairing',
  unpairing: 'settings',
};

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
};

// The actions asked first only while sessions run, and Pair again… always: it forgets the
// pairing.
export const ASKED_ALWAYS: Readonly<Record<ConfirmedAction, boolean>> = {
  stop: false,
  restart: false,
  update: false,
  save: false,
  pair_again: true,
};

// The Runner's service as the app starts it (tillerly-runner service <args>): started when
// installed, else installed (a Runner paired whose service is not).
export const START_ARGS: Readonly<Record<`${boolean}`, readonly string[]>> = {
  true: [SERVICE_VERBS.start],
  false: [SERVICE_VERBS.install],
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

// Where the packaged application keeps the Runner it runs as Node: its asar's bundle.
export const PACKAGED_RUNNER = ['app.asar', 'bundle', 'main.js'] as const;

// The DI tokens of the Runner app: what it was started with and in, and its login items, one per
// platform.
export const APP_OPTIONS = Symbol('APP_OPTIONS');
export const APP_ENVIRONMENT = Symbol('APP_ENVIRONMENT');
export const LOGIN_ITEMS_LIST = Symbol('LOGIN_ITEMS_LIST');
// Where the dashboard built into the application is (bundle/dashboard), and the file the release's
// build names its control plane in (bundle/app/release.json), D180.
export const DASHBOARD_ROOT = Symbol('DASHBOARD_ROOT');
export const RELEASE_FILE = Symbol('RELEASE_FILE');

// The dashboard's pages the menu opens on the control plane: the dashboard owns them; a page
// moved there is moved here.
export const DASHBOARD_PATHS: Readonly<Record<DashboardPage, string>> = {
  runner: '/settings/runner',
  harness: '/settings/harness',
  policies: '/policies',
};
// The longest text the window may copy: a command.
export const COPIED_MAX = 2048;
// This machine's window's size, and the least it may be made.
export const WINDOW_SIZE = { width: 680, height: 780, minWidth: 520, minHeight: 520 } as const;
// The dashboard's window (D180): a laptop's screen, and the least the dashboard's narrow layout
// reads at.
export const DASHBOARD_WINDOW_SIZE = {
  width: 1280,
  height: 800,
  minWidth: 800,
  minHeight: 600,
} as const;

// What tillerly-runner app and app uninstall answer (commands/).
export const APP_SAID = {
  started:
    'The Runner app started: its icon is in the menu bar (the tray on Linux). Run tillerly-runner app again to open its window.',
  removed: 'Removed:',
  none: 'Nothing to remove: the Runner app was not registered at login.',
  // The Runner stays as it is: its service runs it, not the app.
  kept: 'The Runner and its service are kept: quit the app from its menu if it runs.',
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
// The pages a link may open, by the link's host: the dashboard's path of each.
export const OUTSIDE_PAGES: Readonly<Record<string, string>> = {
  join: '/join',
  password: '/password',
};

// The application's two windows (D180), by name: a window's calls are answered to it alone.
export const WINDOWS = {
  dashboard: 'dashboard',
  thisMachine: 'this_machine',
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

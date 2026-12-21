// The bridge between Tillerly Desktop's main process and the dashboard's page (D180,
// `window.tillerlyDesktop`): what the application tells its windows. The page reads it, the main
// process writes it; D200 makes it the desktop's own contract once the desktop is a package.

// Where an update of Tillerly Desktop is, as the application tells its windows: none
// newer, one available, downloading, downloaded and ready for a restart, or a download that failed.
export const DESKTOP_UPDATE_PHASES = [
  'none',
  'available',
  'downloading',
  'ready',
  'failed',
] as const;

// Where this machine's API is, as the application tells the dashboard's window: its state read, its
// service installed, starting, ready, a start that failed, or — the API ready — the person's
// sign-in with the local secret refused; or a start that waits for the system's keychain, locked. An
// application signed in to an API it was given (--url, the release's) says ready at once.
export const DESKTOP_START_PHASES = [
  'reading',
  'installing',
  'starting',
  'ready',
  'failed',
  'sign_in_refused',
  'waiting_keychain',
] as const;

// What failed in a start of this machine's API, in three states: a migration, PostgreSQL, the API.
export const START_FAILURE_KINDS = ['migration', 'postgres', 'api'] as const;

// Where the person's machine is, as the application tells Settings › This machine (D206): what its Runner
// tells on its control socket, its service stopped until start, the application's own command under way,
// and, with this machine's own API (D205), getting ready, getting ready again — once silent, repaired —
// or failed.
export const DESKTOP_MACHINE_PHASES = [
  'online',
  'connecting',
  'offline',
  'not_paired',
  'revoked',
  'stopped',
  'starting',
  'stopping',
  'restarting',
  'saving',
  'pairing',
  'unpairing',
  'getting_ready',
  'repairing',
  'failed',
] as const;

// Why the machine can't run sessions, once it failed (D205): its API refused it, a command of the
// application's failed, what runs the sessions ends as it starts, or it does not answer.
export const MACHINE_FAILURES = ['refused', 'command', 'ends', 'silent'] as const;

// What the page may ask of the machine, each offered by the application when it can be done: the
// window of a Machine confirmation opened again among them, while a job asks (D220).
export const MACHINE_ACTIONS = [
  'start',
  'stop',
  'restart',
  'try_again',
  'show_logs',
  'pair',
  'cancel_pairing',
  'approve_again',
  'pair_again',
  'open_confirmation',
] as const;

// What the pairing of the machine says, with another's control plane (D180): sign in first, under way,
// the person's sessions kept on their other machine, or refused.
export const PAIRING_NOTICES = ['sign_in', 'pairing', 'declined', 'refused'] as const;

// Why the person's notification mutes cannot be shown or changed (D161).
export const MUTES_PROBLEMS = ['not_paired', 'unreachable', 'not_saved'] as const;

// Where the sign-in is kept: in the system's keychain, or in memory where the machine has none (D180).
export const SIGN_IN_KEEPINGS = ['keychain', 'memory'] as const;

// The variables the machine's service records itself, which the page never sets: where the commands are,
// the network's authority, the language and the data folder.
export const RECORDED_VARIABLES: readonly string[] = ['PATH', 'NODE_EXTRA_CA_CERTS', 'LANG'];
export const DATA_DIR_VARIABLE = 'TILLERLY_DATA_DIR';

// The variables the page never sets besides: those that change how Node, npm, Electron, the system's
// loader, a shell, Python, Perl, Ruby or the JVM start the commands the values are given to (D225). A
// proxy and the certificates a company's network needs stay its to set.
// Each name whole:
const UNSETTABLE_NAMES: readonly string[] = [
  'NODE_OPTIONS',
  'NODE_PATH',
  'BASH_ENV',
  'ENV',
  'ZDOTDIR',
  'PYTHONSTARTUP',
  'PYTHONPATH',
  'PERL5OPT',
  'PERL5LIB',
  'RUBYOPT',
  'RUBYLIB',
  'JAVA_TOOL_OPTIONS',
  '_JAVA_OPTIONS',
  'JDK_JAVA_OPTIONS',
];
// and every variable these begin (npm's settings in either case, Electron's, the loader's):
const UNSETTABLE_PREFIXES: readonly string[] = [
  'NPM_CONFIG_',
  'npm_config_',
  'ELECTRON_',
  'LD_',
  'DYLD_',
];
export const UNSETTABLE_VARIABLES = new RegExp(
  `^(?:${UNSETTABLE_NAMES.join('|')}|(?:${UNSETTABLE_PREFIXES.join('|')})\\w*)$`,
);

// The longest value of a variable and the longest path the page may send.
export const VARIABLE_VALUE_MAX = 4096;
export const MACHINE_PATH_MAX = 4096;

// A value a service's file cannot hold whole: a control character but the tab (a carriage return
// ends a line of systemd's unit, and XML takes neither it nor the others).
export const CONTROL_CHARACTERS = /[\u0000-\u0008\u000a-\u001f\u007f]/;

// The home or the root written whole, as the person may type it: `~`, `~/`, `/` (D227).
export const WHOLE_HOME_PATH = /^(?:~\/?|\/+)$/;

// A character a path the person confirms may not hold: a control one, or one that changes how the rest
// of the text reads — the dialog would show another path than the one it allows.
export const UNSEEN_CHARACTERS = /\p{C}/u;

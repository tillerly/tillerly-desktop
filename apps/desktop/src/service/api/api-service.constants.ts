import type { ApiServiceEnd, ApiStartState, StartFailureKind } from './api-service.types';

// The DI token of where the API's service finds its programs and keeps its files (ApiServicePaths).
export const API_SERVICE_PATHS = Symbol('API_SERVICE_PATHS');

// The DI token of the application's version, which the service writes into endpoint.json at each start:
// the application restarts a service that runs a version of its own but older.
export const API_SERVICE_VERSION = Symbol('API_SERVICE_VERSION');

// The moves of the API's start, its state machine (D184): each state and the states it may go to.
// Every state may fail; ready and failed end the start. The migrations are checked before
// PostgreSQL starts — they are read from migrations.json, not from the database —, so that the
// cluster is copied with PostgreSQL stopped and never started twice.
export const API_START_MOVES: Readonly<Record<ApiStartState, readonly ApiStartState[]>> = {
  preparing: ['initializing', 'checking', 'failed'],
  initializing: ['checking', 'failed'],
  checking: ['restoring', 'backing_up', 'postgres_starting', 'failed'],
  restoring: ['postgres_starting', 'failed'],
  backing_up: ['postgres_starting', 'failed'],
  postgres_starting: ['migrating', 'api_starting', 'failed'],
  migrating: ['api_starting', 'failed'],
  api_starting: ['keychain_waiting', 'ready', 'failed'],
  keychain_waiting: ['api_starting', 'failed'],
  ready: [],
  failed: [],
};

// The states a start ends in.
export const API_START_ENDS: readonly ApiStartState[] = ['ready', 'failed'];

// What failed, by the state a start failed in, when what failed did not say: one of three kinds.
export const FAILURE_KINDS: Readonly<Record<ApiStartState, StartFailureKind>> = {
  preparing: 'postgres',
  initializing: 'postgres',
  checking: 'migration',
  restoring: 'migration',
  backing_up: 'migration',
  postgres_starting: 'postgres',
  migrating: 'migration',
  api_starting: 'api',
  keychain_waiting: 'api',
  ready: 'api',
  failed: 'api',
};

// The code the service's process ends with, by how its run ended (D184): a failed
// start with 0, which launchd's KeepAlive and systemd's Restart=on-failure leave stopped until the
// application's Try again; an API that ended once ready with 1, which they restart.
export const API_SERVICE_EXIT_CODES: Readonly<Record<ApiServiceEnd, number>> = {
  failed: 0,
  crashed: 1,
  stopped: 0,
};

// The application's folder's files of the API: the API's data folder, and in it its cluster, the
// cluster being made at the first start, the URL, the failed start and the migrations applied; the
// backups beside it (…/Tillerly/backups/<when>).
export const API_FOLDER = 'api';
export const CLUSTER_FOLDER = 'postgres';
export const CLUSTER_DRAFT_FOLDER = 'postgres.init';
export const ENDPOINT_FILE = 'endpoint.json';
export const FAILURE_FILE = 'start-failure.json';
// What a start waits for, while it waits: the system's keychain, locked or missing (keychain_waiting).
export const WAITING_FILE = 'start-waiting.json';

// The system's keychain item the application and the API's service read (D185, an interface shared
// with the API): its service and account, the API's own names (apps/api/src/config/config.constants.ts).
// The service reads it before it starts the API: a keychain locked — the person not signed in to their
// session yet — is waited for as long as it takes; one missing only for KEYCHAIN_MISSING_MS.
export const KEYCHAIN_SERVICE = 'app.tillerly.desktop';
export const LOCAL_SECRET_ACCOUNT = 'local-secret';
// On Linux the Secret Service or nothing (D211): left to choose, the module falls back to the kernel's
// keyring, in memory, and the keys would be gone at the next start of the machine, every stored
// credential with them. Ignored on macOS.
export const KEYCHAIN_OPTIONS = { linux: { store: 'secret-service' } } as const;
// How the module says there is no Secret Service, as read on Linux: no session bus named, none at its
// address, none of its services providing it — in dbus-daemon's words (Debian, Ubuntu), then in
// dbus-broker's (Fedora). Anything else it refuses is a keychain locked.
export const KEYCHAIN_MISSING =
  /DBUS_SESSION_BUS_ADDRESS|Failed to connect to socket|org\.freedesktop\.secrets was not provided|The name is not activatable/;
// How long a keychain that is not there is waited for before the start fails: one a desktop brings
// with its session may come a little after the service.
export const KEYCHAIN_MISSING_MS = 30_000;
// How often a locked keychain is read again: often enough that the API starts soon after the person
// unlocks it, seldom enough that the wait costs nothing.
export const KEYCHAIN_WAIT_MS = 2_000;
export const MIGRATIONS_FILE = 'migrations.json';
export const BACKUPS_FOLDER = 'backups';
// A backup holds the cluster's folder and the migrations it had (restoring is copying both back).
export const BACKUP_CLUSTER = 'postgres';
// The backups kept: the last three; the others removed once a new one is taken.
export const BACKUPS_KEPT = 3;
// A cluster's folder: PostgreSQL refuses one readable by others.
export const CLUSTER_MODE = 0o700;
// The file every cluster holds, by which one is known to be there.
export const CLUSTER_MARK = 'PG_VERSION';

// Where the installed application holds the API's service's programs, from the folder of its
// bundles (<Resources>/app.asar/bundle): its Resources two folders up; there PostgreSQL's
// binaries and Prisma's schema engine, by architecture, outside the archive; in the archive the API's
// bundle and the Prisma CLI; unpacked beside it the API's schema, migrations and Prisma's
// configuration, which the schema engine — no Node — reads from the disk.
export const RESOURCES_FROM_BUNDLE = ['..', '..'];
export const POSTGRES_BIN = ['postgres', 'bin'];
export const SCHEMA_ENGINE = ['prisma', 'schema-engine'];
// The API's bundle two folders under bundle/api, as its compiled files are under apps/api: the API finds
// its prompts two folders up from its code (api-paths.ts), and so finds bundle/api/prompts.
export const API_MAIN = ['app.asar', 'bundle', 'api', 'dist', 'app', 'main.js'];
export const PRISMA_CLI = [
  'app.asar',
  'bundle',
  'api',
  'node_modules',
  'prisma',
  'build',
  'index.js',
];
export const PRISMA_DIR = ['app.asar.unpacked', 'bundle', 'api', 'prisma'];
export const PRISMA_CONFIG = 'prisma.config.mjs';
export const MIGRATIONS_FOLDER = 'migrations';

// The database (D184): one role and one database, `tillerly`, which the
// system's user reaches by peer authentication on the Unix socket only — no password, no TCP.
export const DATABASE_ROLE = 'tillerly';
export const DATABASE_NAME = 'tillerly';
// The API's own role (D184): it owns nothing and may only read and write the rows —
// SELECT, INSERT, UPDATE, DELETE on the tables, USAGE and SELECT on the sequences —, so that an SQL
// injection in the API cannot drop or alter a table, COPY … TO PROGRAM or ALTER SYSTEM. `tillerly`
// keeps initdb and the migrations and owns every table. Made when the cluster is made, never added to
// a cluster made before.
export const API_DATABASE_ROLE = 'tillerly_api';
// The roles the system's user may connect as, by peer on the socket: the migrations', the API's.
export const DATABASE_ROLES: readonly string[] = [DATABASE_ROLE, API_DATABASE_ROLE];
// What PostgreSQL in single-user mode is given when the cluster is made: on the database
// `postgres`, the database and the API's role; then on `tillerly`, the rights the API's role gets on
// whatever `tillerly` makes there — every table and sequence of the migrations, made after.
export const CLUSTER_STATEMENTS: Readonly<Record<'cluster' | 'database', readonly string[]>> = {
  cluster: [`CREATE DATABASE ${DATABASE_NAME};`, `CREATE ROLE ${API_DATABASE_ROLE} LOGIN;`],
  database: [
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${DATABASE_ROLE} IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${API_DATABASE_ROLE};`,
    `ALTER DEFAULT PRIVILEGES FOR ROLE ${DATABASE_ROLE} IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${API_DATABASE_ROLE};`,
  ],
};
// The database single-user mode is run on to make the cluster's database and role.
export const MAINTENANCE_DATABASE = 'postgres';
// pg_hba.conf and pg_ident.conf, written once initdb made the cluster: the socket only, the system's
// user mapped to the two roles; nothing else is let in.
export const IDENT_MAP = 'tillerly';
export const HBA_FILE = 'pg_hba.conf';
export const IDENT_FILE = 'pg_ident.conf';

// initdb's arguments beside the folder (ICU's root collation, the same on macOS and Linux; the
// socket by peer, TCP refused) — run with an empty environment, so that LC_* is C.
export const INITDB_ARGUMENTS = [
  '-U',
  DATABASE_ROLE,
  '-E',
  'UTF8',
  '--locale-provider=icu',
  '--icu-locale=und',
  '--auth-local=peer',
  '--auth-host=reject',
  '--no-instructions',
];

// What PostgreSQL in single-user mode writes of a statement that failed, though it ends with 0.
export const SINGLE_USER_ERROR = /\b(ERROR|FATAL):/;

// The socket's folder: a folder of the user's own temporary folder on macOS (getconf
// DARWIN_USER_TEMP_DIR) or of $XDG_RUNTIME_DIR on Linux, short enough for a Unix socket's path.
export const SOCKET_FOLDER = 'tillerly';
export const SOCKET_FOLDER_MODE = 0o700;
export const DARWIN_GETCONF = '/usr/bin/getconf';
export const DARWIN_TEMP_DIR = ['DARWIN_USER_TEMP_DIR'];
export const RUNTIME_DIR_VARIABLE = 'XDG_RUNTIME_DIR';
// PostgreSQL's socket in that folder, by the port it would listen on (no TCP: only its name).
export const POSTGRES_PORT = 5432;
export const SOCKET_FILE = `.s.PGSQL.${POSTGRES_PORT}`;
// The longest path of a Unix socket, its final NUL apart: macOS's sun_path holds 104 bytes (Linux 108).
export const SOCKET_PATH_MAX = 103;

// PostgreSQL started on the socket only: no TCP, the socket the user's only.
export const POSTGRES_SETTINGS = ['listen_addresses=', 'unix_socket_permissions=0700'];
// postmaster.pid: its first line the postmaster's process, its second its folder, its last "ready"
// once it takes connections.
export const POSTMASTER_PID = 'postmaster.pid';
export const POSTMASTER_READY = 'ready';

// How long each part may take, and how often a wait looks again.
export const POSTGRES_READY_MS = 60_000;
export const API_READY_MS = 120_000;
export const WAIT_POLL_MS = 100;
export const INITDB_TIMEOUT_MS = 120_000;
export const MIGRATION_TIMEOUT_MS = 600_000;
export const STOP_GRACE_MS = 30_000;

// What the API is given (D184): production, its secrets in the keychain, its port, its
// folder and its socket — nothing secret, no DATABASE_URL —; beside them only what a process of the
// user needs to reach the keychain (the home, the user, the session's bus on Linux).
export const API_ENVIRONMENT = {
  env: 'TILLERLY_ENV',
  production: 'production',
  secrets: 'TILLERLY_SECRETS',
  keychain: 'keychain',
  port: 'TILLERLY_PORT',
  dataDir: 'TILLERLY_DATA_DIR',
  socket: 'TILLERLY_DATABASE_SOCKET',
} as const;
export const SYSTEM_VARIABLES: readonly string[] = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'LANG',
  'TMPDIR',
  'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
];
// What migrate deploy is given beside them: its schema engine, the socket, and Prisma told to ask the
// network nothing — no update check, no usage sent.
export const MIGRATION_VARIABLES = {
  engine: 'PRISMA_SCHEMA_ENGINE_BINARY',
  quiet: [
    ['CHECKPOINT_DISABLE', '1'],
    ['PRISMA_HIDE_UPDATE_MESSAGE', '1'],
  ],
} as const;

// What Prisma's migrate deploy says of a migration that failed (P3018): its name, and the database's
// error on the line after "Database error:".
export const PRISMA_MIGRATION_NAME = /^Migration name: (\S+)$/m;
export const PRISMA_DATABASE_ERROR = /^Database error:\n(.+)$/m;

// The first line of what failed, read from a child's output: a line that starts as an error
// does, else one that names one; at most this long — a minified bundle's stack quotes its code.
export const FAILURE_LINE_STARTS = /^([A-Za-z]*Error\b|FATAL\b|ERROR\b|PANIC\b)/;
export const FAILURE_LINE_NAMES = /error|fatal|failed/i;
export const FIRST_LINE_MAX = 300;

// The first lines the start's failures say: the first line of what failed.
export const START_SAID = {
  noKeychain:
    'This machine has no keychain (Secret Service), where Tillerly keeps its keys. Install GNOME Keyring or KWallet, sign in to your desktop again, then try again.',
  newerDatabase:
    'This database was migrated by a newer Tillerly: install that version again, or put back a copy from before it.',
  noRuntimeDir: `${RUNTIME_DIR_VARIABLE} is not set: PostgreSQL's socket has no folder of the user's session.`,
  socketFolderUnsafe: (folder: string) =>
    `${folder} is not a folder of this user's only (0700): PostgreSQL's socket is not put there.`,
  socketPathLong: (path: string) =>
    `PostgreSQL's socket path is longer than a Unix socket's ${SOCKET_PATH_MAX} characters: ${path}`,
  postgresEnded: (code: number | null) => `PostgreSQL ended with code ${code ?? 'none'}.`,
  postgresSlow: `PostgreSQL did not take connections within ${POSTGRES_READY_MS / 1000} s.`,
  portTaken: (port: number) =>
    `Port ${port} is used by another program: the API cannot listen on it.`,
  apiEnded: (code: number | null) => `The API ended with code ${code ?? 'none'}.`,
  apiSlow: `The API did not answer within ${API_READY_MS / 1000} s.`,
  migrationFailed: 'The migration failed.',
  migrationOf: (name: string, error: string) => `Migration ${name} failed: ${error}`,
} as const;

// What the commands of the API's service print (ApiReportUtils).
export const API_SAID = {
  installed: 'Installed and started.',
  started: 'Started: it starts at every login again.',
  restarted: 'Restarted.',
  noUrl: 'not chosen yet: the first start chooses it',
  lastStartOk: 'started',
  waitingKeychain: 'waiting for the system keychain to be unlocked',
} as const;

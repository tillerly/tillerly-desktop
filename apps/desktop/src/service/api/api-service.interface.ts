import type { ChildProcess } from 'node:child_process';
import type { DomainError } from '../../common/domain-error';
import type { RunnerEdition } from '../../config/config.types';
import type { ServiceState } from '../service.interface';
import type {
  ApiStartState,
  AppliedMigrations,
  ChildWait,
  Endpoint,
  KeychainRefusalKind,
  StartFailure,
  StartWaiting,
} from './api-service.types';

// Where the API's service finds its programs and keeps its files: the binary that runs it as
// Node (Electron's, ELECTRON_RUN_AS_NODE), the application's folder and, in it, the API's data folder,
// its cluster and the draft of it initdb writes, its three files, and the backups; PostgreSQL's
// binaries, the API's bundle, the Prisma CLI, its schema engine and the folder of the schema, the
// migrations and Prisma's configuration.
export interface ApiServicePaths {
  node: string;
  dataDir: string;
  apiDir: string;
  cluster: string;
  clusterDraft: string;
  endpointFile: string;
  failureFile: string;
  waitingFile: string;
  migrationsFile: string;
  backupsDir: string;
  postgresBin: string;
  apiMain: string;
  prismaCli: string;
  prismaDir: string;
  schemaEngine: string;
}

// What a start knows once its folders are ready (preparing): whether a cluster is there, the last
// start's failure, and the migrations its last successful migrate deploy applied — null for a cluster
// never migrated.
export interface ApiStartFacts {
  clusterExists: boolean;
  failure: StartFailure | null;
  applied: AppliedMigrations | null;
}

// The migrations of the bundle against those applied: those to apply, and those applied that the
// bundle does not know — a database migrated by a newer Tillerly.
export interface MigrationsCheck {
  bundled: string[];
  pending: string[];
  unknown: string[];
}

// What a start decides after checking: the facts, and the check.
export interface CheckedFacts {
  facts: ApiStartFacts;
  check: MigrationsCheck;
}

// One row of a rule table of the start: when it holds, the state it goes to.
export interface ApiStartRule<T> {
  holds: (facts: T) => boolean;
  next: ApiStartState;
}

// One rule of a refusal (the socket's folder, a newer database, a port): when it does not hold, why.
export interface ApiStartRefusal<T> {
  holds: (facts: T) => boolean;
  refusal: (facts: T) => DomainError;
}

// What the socket's folder is checked on: its path, whether it is a folder and not a link, its
// owner and mode against the user's, and the socket's whole path.
export interface SocketFolderFacts {
  folder: string;
  directory: boolean;
  owner: number;
  uid: number;
  mode: number;
  socketPath: string;
}

// A start under way: its facts, the check of its migrations, where PostgreSQL's socket is, the API's
// port, and the backup it took or put back — what start-failure.json names.
export interface ApiStartRun {
  facts: ApiStartFacts;
  check: MigrationsCheck;
  socketFolder: string;
  port: number;
  backup: string | null;
}

// What the API's service's commands say of it (ApiReportUtils): its state as its manager knows it,
// the API's URL once chosen, and the last start's failure.
export interface ApiReportFacts {
  state: ServiceState;
  endpoint: Endpoint | null;
  failure: StartFailure | null;
  waiting: StartWaiting | null;
}

// A row of what a report says of the last start (ApiReportUtils): when it holds, and what it says.
export interface ApiLastStartRow {
  holds: (facts: ApiReportFacts) => boolean;
  says: (facts: ApiReportFacts) => string;
}

// What api install is refused on (ApiCommandsService): the edition it runs in.
export interface ApiInstallRule {
  holds: (edition: RunnerEdition) => boolean;
  refusal: () => DomainError;
}

// How a child of the service ended: its code, or null when a signal ended it.
export interface ChildEnd {
  code: number | null;
}

// A child of the service — PostgreSQL, the API — running: the process, its end once it ends, and what
// it wrote so far, its lines also written to the service's log.
export interface ServiceChild {
  process: ChildProcess;
  ended: Promise<ChildEnd>;
  output: () => string;
}

// What a wait for a child reads at each look (ServiceChildUtils.until): whether it is ready, whether
// it ended, whether the time is out.
export interface ChildWaitFacts {
  ready: boolean;
  ended: boolean;
  late: boolean;
}

// One rule of that wait: when it holds, how the wait ends.
export interface ChildWaitRule {
  holds: (facts: ChildWaitFacts) => boolean;
  wait: ChildWait;
}

// What a child is started with: its program, its arguments, its environment (built, never inherited).
export interface ServiceChildSpec {
  file: string;
  args: string[];
  env: NodeJS.ProcessEnv;
}

// The system's keychain refusing to be read: why, and in its own words.
export interface KeychainRefusal {
  kind: KeychainRefusalKind;
  said: string;
}

// The wait for the keychain as it was last read: what it refuses, null once it can be read, and since
// when (ms) it refuses for that kind of reason.
export interface KeychainWait {
  refusal: KeychainRefusal | null;
  since: number;
}

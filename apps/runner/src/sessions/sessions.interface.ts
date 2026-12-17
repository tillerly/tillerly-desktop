import type { ChildProcess } from 'node:child_process';
import type { Dirent } from 'node:fs';
import type { FileDenialScope } from '../harnesses/harnesses.types';
import type {
  HarnessAdapterShape,
  HarnessInvocation,
  HarnessPermissionPrompt,
  FileDenial,
  HarnessSandbox,
} from '../harnesses/harnesses.interface';
import type { DestinationAnswer } from '../egress/egress.interface';
import type { MachineSettings } from '../protocol/machine-settings/machine-settings.types';
import type { SandboxReport } from '../protocol/sandbox/sandbox.types';
import type {
  AgentPolicy,
  HarnessEvent,
  LoadedServer,
} from '../protocol/harnesses/harnesses.types';
import type { TicketPlace, WorkingArea } from '../projects/projects.interface';
import type { LogEntry, RunFailure, RunJob, RunReporter } from '../protocol/runs/runs.interface';
import type { LogKind, ResultEvent, StopReason } from '../protocol/runs/runs.types';
import type { MemberGrants } from '../protocol/policies/policies.types';
import type { DomainError } from '../common/domain-error';

export interface EnvironmentInput {
  adapter: Pick<HarnessAdapterShape, 'envToRemove' | 'apiKeyEnv' | 'passedEnvPrefixes'>;
  apiKey: string | null;
  repoPath: string | null;
  // The run's TMPDIR.
  tmpDir: string;
  // The names the machine's settings pass beside the allowlist: none until they are built.
  machineVariables: readonly string[];
  // The variables its adapter sets for the session (HarnessInvocation.env).
  harnessEnv: Readonly<Record<string, string>>;
  // Its command secrets' values by their variables (D153).
  secretValues: Readonly<Record<string, string>>;
}

export interface NodeBinInput {
  repoPath: string;
  home: string;
}

// The folders a session is given beside its working folder, read against its rules: its
// policy, its table of rules, and its clones — the one exception, given for their guidance.
export interface AddDirsInput {
  policy: Pick<AgentPolicy, 'shell' | 'git' | 'files'>;
  addDirs: readonly string[];
  denials: readonly FileDenial[];
  clones: readonly string[];
}

// What the confinement of a session is built from, on the Runner's machine: the member's home,
// the data directory of the service, and the local secrets of the clones it reads.
export interface SandboxPlace {
  home: string;
  dataDir: string;
  // Where its commands write: its worktrees or its plan's folder (WorkingArea.writable), its run's
  // TMPDIR, and the caches the machine's settings add to SESSION_CACHES.
  writable: readonly string[];
  tmpDir: string;
  machineCaches: readonly string[];
  // The folders the machine's settings add to HOME_NO_READ.
  machineNoRead: readonly string[];
  // What of the user's session it never reads: on Linux, the session bus and the keychain's folder
  // (SessionBusUtils).
  sessionBus: readonly string[];
  // Its harness's own login (HarnessAdapterShape.homeNoRead), relative to the home.
  harnessNoRead: readonly string[];
  clones: readonly string[];
  localSecrets: readonly string[];
  // The application the Runner runs within, which a session never reads (D203): its signed binary,
  // run as Node, would read what the keychain trusts it with.
  applicationPaths: readonly string[];
  // The repositories of the session's tickets, whose configuration and hooks it never writes (D86).
  tickets: readonly TicketPlace[];
  // The folders of the tickets of its project's other slots, which it never writes (D86).
  otherSlotsTickets: readonly string[];
  // The folders of the Runner's worktrees beside every clone it serves but its slot's, which it never
  // writes either (D90): what the Runner lists and deletes there is never a session's.
  otherWorktrees: readonly string[];
  // The hosts its commands never reach: its code host's (D87).
  unreachableHosts: readonly string[];
  // The port of the Runner's proxy its commands' network goes through (D133); null: none.
  proxyPort: number | null;
  // The commands its member's Policy runs outside the sandbox (D153).
  outsideCommands: readonly string[];
  // The files and folders of NO_READ_NAMES and NO_WRITE_NAMES named by their paths, where its sandbox
  // does not read the names (NamedFilesUtils, D113).
  namedFiles: NamedFiles;
}

// What a sandbox that does not read the names gets by path: what no command reads (every `.env` but
// `.env.example`), and what no confined command writes (every `.git`).
export interface NamedFiles {
  noRead: readonly string[];
  noWrite: readonly string[];
}

// Where to look for the files of NO_READ_NAMES (NamedFilesUtils): the platform says whether to, the
// roots where, and no folder of `skipped` is looked in.
export interface NamedFilesInput {
  platform: NodeJS.Platform;
  roots: readonly string[];
  skipped: readonly string[];
}

// A bounded walk below some folders (BoundedWalkUtils): the entries `keeps` keeps, down to WALK_DEPTH
// folders, never in a folder named one of `skippedNames` (WALK_SKIPPED for the home,
// WORKING_FOLDER_SKIPPED for the working folders) nor of `skipped` (by path), never through a
// link to a folder.
export interface BoundedWalkInput {
  roots: readonly string[];
  skippedNames: readonly string[];
  skipped: readonly string[];
  keeps: (entry: Dirent) => boolean;
}

// The same walk on its way down: the folders of `skipped` as a set.
export interface BoundedWalk {
  skippedNames: readonly string[];
  skipped: ReadonlySet<string>;
  keeps: (entry: Dirent) => boolean;
}

// What a walk found: the entries kept, and the folders it could not list — one that vanished
// meanwhile is in neither. Its caller decides what an unlisted folder means; the walk never hides one.
export interface BoundedWalkFound {
  kept: string[];
  unlisted: string[];
}

// What a session's working folders are checked against before it starts: the folders, and
// its one table of rules, of which the rows it may not read count; the user, by whose home and name a
// build tool's folders are found, and the folders the machine's settings let a link land on.
export interface WorkingFolderLinksInput {
  roots: readonly string[];
  denials: readonly FileDenial[];
  owner: LinkAllowanceOwner;
  machineLinkAllow: readonly string[];
  // The caches a confined session writes (RunSandboxUtils.writableCachesOf): an allowed link landing
  // in one does not count.
  writableCaches: readonly string[];
}

// Whose machine a build tool's folders are found on.
export interface LinkAllowanceOwner {
  home: string;
  user: string;
}

// A link to a folder outside the working folders a session may hold: its names, and the
// folders it must land in.
export interface LinkAllowance {
  names: readonly string[];
  rootsOf: (owner: LinkAllowanceOwner) => string[];
}

// The same, its folders resolved (`/var` is `/private/var` on macOS).
export interface LinkAllowed {
  names: readonly string[];
  roots: readonly string[];
}

// A link of a working folder, the real path it lands on, and whether that is a folder.
export interface LinkLanding {
  link: string;
  real: string;
  isFolder: boolean;
}

// A row a session may not read: its target as written and, for a path, as the disk resolves it.
export interface UnreadRow {
  scope: FileDenialScope;
  targets: readonly string[];
}

// A job the local Runner holds: from when it receives it, so that a cancel that arrives while its
// files are written is heard, and with its process once that is spawned.
export interface ActiveJob {
  child: ChildProcess | null;
  // Why it stops; null while nothing stopped it. A cancel and the Runner's end write it whatever it
  // holds; what its own process did (OwnStopReason) only while it is null.
  stopReason: StopReason;
  // Aborted on a cancel or the Runner's end: stops what its checkout runs before the harness (a clone).
  stopping: AbortController;
  // Settles once the job is over, its files removed: what a shutdown waits for.
  ended: Promise<void>;
  // How long it waited for its machine to confirm its Policy (D160): taken from its harness's timeout.
  waitedMs: number;
}

// What the harness printed, gathered while it runs.
export interface JobOutput {
  result: ResultEvent | null;
  lastStderr: string;
  sessionId: string | null;
  // The number of the last line reported.
  seq: number;
  // The MCP servers the harness loaded that the session was not given, nor hid.
  unknownServers: string[];
  // The MCP servers the session was given that its harness did not load, each with its status (D182).
  missingServers: string[];
  // The values of its command secrets by their variables (D153): in its harness's environment, never
  // in a line it reports.
  secretValues: Record<string, string>;
  // The folders of code a hint was given for, each once a session.
  hintedCaches: string[];
}

// A failed tool's output read for the folders of code the sandbox refused: the home they are
// in, and those hinted already.
export interface CacheHintInput {
  kind: LogKind;
  text: string;
  home: string;
  hinted: readonly string[];
}

// A harness process being run, and where what it prints goes.
export interface JobProcess {
  job: RunJob;
  area: WorkingArea;
  adapter: HarnessAdapterShape;
  binaryPath: string;
  invocation: HarnessInvocation;
  report: RunReporter;
  output: JobOutput;
  active: ActiveJob;
  // The run's TMPDIR, its harness's TMPDIR.
  tmpDir: string;
  // The variables the machine's settings pass beside the allowlist.
  machineVariables: readonly string[];
}

export interface JobEventInput {
  event: HarnessEvent;
  report: RunReporter;
  output: JobOutput;
  // What the session's init is read against, in order: the first that finds servers stops it.
  initChecks: readonly InitCheck[];
}

// A check of the servers a session started with (its init), by its adapter's rule: the servers it
// finds — given ones that did not load (D182), loaded ones nothing hid —, and the stop they call for.
export interface InitCheck {
  serversOf: (loaded: readonly LoadedServer[]) => string[];
  stop: (servers: string[]) => void;
}

// A job about to start its harness: everything but the invocation, prepared at each attempt.
export interface JobAttempt extends Omit<JobProcess, 'invocation'> {
  prepare: () => Promise<HarnessInvocation>;
}

// A job about to be prepared (SessionPreparationService.within, D193), and where what its preparation
// says goes.
export interface SessionPreparationInput {
  job: RunJob;
  active: ActiveJob;
  // What its harness prints, gathered: its command secrets' values are written there before anything
  // of the session can ask.
  output: JobOutput;
  // A line of the run's log.
  tell: (message: string) => void;
  // A text of the session redacted of its command secrets, as what leaves the Runner is (D154).
  redact: (text: string) => string;
}

// A job's harness, its CLI here, the working area its checkout resolved and its private folders: what
// is resolved before what it is granted.
export interface ResolvedJob {
  adapter: HarnessAdapterShape;
  binaryPath: string;
  area: WorkingArea;
  filesDir: string;
  tmpDir: string;
}

// What the harness starts with once its session is prepared: everything its invocation is built
// from, at each attempt.
export interface PreparedSession {
  adapter: HarnessAdapterShape;
  binaryPath: string;
  area: WorkingArea;
  sandbox: HarnessSandbox | null;
  // Its one table of rules (RunSandboxUtils.denialsOf).
  denials: FileDenial[];
  // The run's private folder (RunFilesService.dirOf), one folder under <dataDir>/runs (D176).
  filesDir: string;
  // The run's TMPDIR (RunFilesService.tmpDirOf).
  tmpDir: string;
  // The variables the machine's settings pass beside the allowlist.
  machineVariables: readonly string[];
}

// A job held and prepared, and where what its harness prints goes: what each start of its harness is
// built from (LocalRunner).
export interface PreparedJob {
  job: RunJob;
  report: RunReporter;
  output: JobOutput;
  active: ActiveJob;
  prepared: PreparedSession;
}

// What a prepared session ended with: its harness's failure, if any, and what its proxy counted.
export interface PreparedOutcome {
  failure: RunFailure | null;
  sandbox: SandboxReport;
}

// A job in its working area, about to be granted what runs outside its sandbox (SessionGrantsService).
export interface SessionGrantsInput {
  job: RunJob;
  area: WorkingArea;
  active: ActiveJob;
  output: JobOutput;
  tell: (message: string) => void;
  redact: (text: string) => string;
  // Its harness's permission prompt, which its Permission requests answer (D154).
  prompt: HarnessPermissionPrompt;
}

// What a session is granted outside its sandbox while it runs: the commands its machine confirmed
// (D160), whether it asks its member beyond its job (D154), and how its proxy asks for a destination.
export interface SessionGrants {
  outsideCommands: readonly string[];
  asks: boolean;
  askDestination: (destination: string, hold: AbortSignal) => Promise<DestinationAnswer>;
}

// A job granted what runs outside its sandbox, about to be confined (SessionConfinementService).
export interface SessionConfinementInput {
  job: RunJob;
  area: WorkingArea;
  adapter: HarnessAdapterShape;
  tmpDir: string;
  grants: SessionGrants;
  tell: (message: string) => void;
}

// A session confined: its sandbox, its one table of rules, and the variables its machine passes.
export interface SessionConfinement {
  sandbox: HarnessSandbox | null;
  denials: FileDenial[];
  machineVariables: readonly string[];
}

// What a session's sandbox is built around (SandboxPlaceService): its area, its harness's own login,
// its TMPDIR, the hosts it never reaches, its proxy's port and the commands it runs outside.
export interface SandboxPlaceInput {
  area: WorkingArea;
  adapter: Pick<HarnessAdapterShape, 'homeNoRead'>;
  tmpDir: string;
  unreachableHosts: readonly string[];
  proxyPort: number | null;
  outsideCommands: readonly string[];
}

// The place of a session's sandbox, and the machine's settings it was read with.
export interface SandboxPlaceRead {
  place: SandboxPlace;
  machine: MachineSettings;
}

// A job, the working area its checkout resolved on this machine, and its harness's CLI here.
export interface JobSpecInput {
  job: RunJob;
  area: WorkingArea;
  binaryPath: string;
  sandbox: HarnessSandbox | null;
  // Where it never writes nor reads (RunSandboxUtils.denialsOf).
  denials: FileDenial[];
  // The run's private folder (RunFilesService.dirOf).
  filesDir: string;
  // Where the Runner's server serves its tools, asked only for a session granted them, and relays the
  // workflow MCP server (D94): known once the server listens (TicketToolsServer).
  toolsUrl: () => string;
  relayUrl: () => string;
}

// A line the harness printed, and where it is reported.
// A line of the log read for the hints of the caches: its kind and its text.
export interface CacheHintsLine {
  report: RunReporter;
  output: JobOutput;
  text: string;
  kind: LogKind;
}

export interface JobLineInput {
  report: RunReporter;
  output: JobOutput;
  entry: LogEntry;
}

// What a command secret's command gave: its exit code and its output, trimmed.
export interface CommandSecretOutcome {
  variable: string;
  code: number;
  value: string;
}

// A command's program and its arguments, as a process is started with them.
export interface CommandArgv {
  file: string;
  args: string[];
}

// A fixed limit the Runner checks on a job's member's Policy (D153): the refusals it gives, as a
// list — none when the limit holds.
export interface MemberPolicyRow {
  refusalsOf: (grants: MemberGrants, harnessPrefixes: readonly string[]) => DomainError[];
}

// A way a command secret's command gives no value: the failure, as a list — none when it gave one.
export interface CommandSecretFailureRow {
  failuresOf: (outcome: CommandSecretOutcome) => DomainError[];
}

// What says where the user's session bus is (SessionBusUtils): the platform, the user, and their
// runtime folder as the Runner's environment names it ($XDG_RUNTIME_DIR), if it does.
export interface SessionBusFacts {
  platform: NodeJS.Platform;
  uid: number;
  runtimeDir: string | undefined;
}

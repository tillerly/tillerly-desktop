import type { DomainError } from '../common/domain-error';
import type {
  AgentPolicy,
  HarnessAuthMode,
  HarnessEvent,
  HarnessReport,
  HarnessServer,
  HarnessUsageReading,
  LoadedServer,
} from '../protocol/harnesses/harnesses.types';

import type { HarnessCheckResult, McpHttpServer } from '../protocol/harnesses/harnesses.interface';
import type {
  FileDenialAccess,
  FileDenialScope,
  PermissionPromptCall,
  PermissionPromptReading,
} from './harnesses.types';

// One rule of a session's files (D176): what it never writes or never reads, by a path or by a
// name in any folder. A session's rules are one table, which its harness writes both as its sandbox's
// (what its commands do) and as its permissions (what its file tools do): Claude Code's sandbox
// confines Bash only.
export interface FileDenial {
  access: FileDenialAccess;
  scope: FileDenialScope;
  target: string;
}

// Where a confined session's commands may write, as absolute paths of the Runner's machine, and where
// their network goes; where they never write nor read is the session's table of rules
// (HarnessRunSpec.denials). Its working folder is writable too, whatever this says; the network
// goes through the Runner's proxy of the session (D133), whose port the harness's sandbox lets the
// commands out to and nowhere else.
export interface HarnessSandbox {
  // Its worktrees or its plan's folder, the run's TMPDIR, the tools' caches and those the machine's
  // settings add: nothing else of the machine.
  writable: string[];
  // The hosts its commands never reach: the code host's for a confined session (D87), every one
  // (`*`) for a session whose commands only read git's history (D88).
  unreachable: string[];
  // The port of the Runner's proxy on 127.0.0.1 its commands go out through, as their HTTP and SOCKS
  // proxy (D133); null: the harness's own, for a sandbox that reaches no host.
  proxyPort: number | null;
  // Whether a command in it runs with no rule allowing it: a confined shell's does; the commands of a
  // session that only reads git's history are still those its rules allow.
  approvesCommands: boolean;
  // The commands its member's Policy runs outside it (D153), each exactly as its rule writes it: no
  // argument added, never a line with anything else in it.
  outsideCommands: string[];
}

export interface HarnessRunSpec {
  binaryPath: string;
  prompt: string;
  model: string;
  cwd: string;
  addDirs: string[];
  // What the agent may do, for the adapter to write in its harness's words.
  policy: AgentPolicy;
  // Where it never writes nor reads (D176): one table, written as its sandbox's rules when it has
  // one and as its permissions always — the local secrets of its clones and every `.env` (D113)
  // among them.
  denials: FileDenial[];
  // The member's clones it works from (WorkingArea.clones): it reads them, never changes them.
  clones: string[];
  // The confinement of its commands, when its policy's shell is confined; null: none.
  sandbox: HarnessSandbox | null;
  mcpServers: Record<string, McpHttpServer>;
  // A private folder for the files of this run, removed when the run ends.
  filesDir: string;
  // The session's timeout: a call of the Runner's MCP server may wait as long — a Permission request
  // its member answers within it (D154).
  timeoutMs: number;
  // Whether the harness asks the Runner's ask_permission for what none of its rules decides (D154): a
  // session granted it; one of a control plane before D154 is not, and its harness denies as before.
  asksPermissions: boolean;
  // Continues an earlier conversation of the harness instead of starting a new one.
  resumeSessionId?: string;
}

export interface HarnessInvocation {
  command: string;
  args: string[];
  // The MCP servers the session may load: the ones it is given, and the ones its settings hide. Any
  // other the harness loads by itself is one nothing hid (LocalRunner stops the session on it).
  knownServers: string[];
  // The MCP servers the session is given (D182): its MCP configuration's and those of its grants the
  // harness authorizes, by the names the harness knows them by. One its session did not load stops it
  // before its agent works.
  givenServers: string[];
  // The variables of the harness's own its adapter sets for this session, beside the environment the
  // Runner builds (RunEnvironmentUtils).
  env: Record<string, string>;
}

// What a Permission request came to (D154), as a harness's permission prompt tool answers it: allowed,
// or refused with why, in words for its agent.
export interface PermissionVerdict {
  allowed: boolean;
  message: string;
}

// How a harness asks the Runner for what none of its rules decided (D154): the call of its
// permission prompt tool read as a Permission request — or refused at once —, and the verdict written
// back as the harness reads it. A harness's words, known to its adapter only.
export interface HarnessPermissionPrompt {
  permissionReadingOf(call: PermissionPromptCall): PermissionPromptReading;
  permissionAnswerOf(verdict: PermissionVerdict, call: PermissionPromptCall): object;
}

export interface HarnessEventParser {
  parseLine(line: string): HarnessEvent[];
}

// With an API key, the Runner checks only that the CLI starts: the API holds the key and judges it.
export interface HarnessCheckInput {
  binaryPath: string;
  authMode: HarnessAuthMode;
}

// What a session's start is read against by its harness's own state (D176): its working
// folder, every folder it is given, the user's home and the Runner's environment, where the harness
// finds its configuration.
export interface HarnessStartInput {
  cwd: string;
  workingFolders: readonly string[];
  home: string;
  environment: Readonly<Record<string, string | undefined>>;
}

export interface UsageInput {
  binaryPath: string;
  // A folder of the service: the reading must not run in a repository.
  cwd: string;
}

// What the Runner needs from an agent CLI: the shape HarnessAdapter implements.
export interface HarnessAdapterShape extends HarnessPermissionPrompt {
  readonly key: string;
  // The environment variable that carries an API key, when the harness does not use its own login.
  readonly apiKeyEnv: string;
  // The environment variables to remove before starting the harness.
  readonly envToRemove: readonly string[];
  // The prefixes of the Runner's variables a session of the harness is given beside the allowlist
  // (D176): its own settings and its endpoint's, never the rest of the Runner's environment.
  readonly passedEnvPrefixes: readonly string[];
  // The files of the home that hold the harness's own login, which no session reads (D176).
  readonly homeNoRead: readonly string[];
  // The prefixes of the variables that change how the harness starts or whom it calls: no command
  // secret of a member's Policy sets one (D153).
  readonly reservedEnvPrefixes: readonly string[];
  resolveBinary(configured: string | null): Promise<string | null>;
  check(input: HarnessCheckInput): Promise<HarnessCheckResult>;
  // The MCP servers the harness authorizes itself (an OAuth login, a server it was told of), with
  // whether each is connected: what the Runner reports.
  listServers(binaryPath: string): Promise<HarnessServer[]>;
  prepare(spec: HarnessRunSpec): Promise<HarnessInvocation>;
  // MCP servers a session of this CLI loaded that its settings did not know: hidden from the next.
  rememberServers(binaryPath: string, names: readonly string[]): void;
  // Of the servers a session reports loaded, those it may not load (HarnessInvocation.knownServers),
  // compared as the harness tells two names apart.
  serversNotKnown(known: readonly string[], loaded: readonly string[]): string[];
  // Of the servers a session is given (HarnessInvocation.givenServers), those it did not load or
  // cannot use, each with its status in the harness's words (D182).
  serversMissing(given: readonly string[], loaded: readonly LoadedServer[]): string[];
  // What a member does about a server given that did not load, in the harness's words (D182).
  readonly missingServersHelp: string;
  createParser(): HarnessEventParser;
  // The plan usage of the account logged in, read without a model call; absent when the harness
  // cannot tell it (its descriptor's readsUsage says the same, a spec holds the two together).
  readUsage?(input: UsageInput): Promise<HarnessUsageReading>;
  // What the harness's own state says against starting a session in these folders.
  startRefusalOf(input: HarnessStartInput): Promise<DomainError | null>;
}

// A check of the harnesses on the Runner's machine, and the last ask of the API it had heard when it
// started (null: none since the Runner started): what its report answers.
export interface HarnessCheckRun {
  reports: HarnessReport[];
  askedAt: Date | null;
}

import type { ProcessExit } from '../common/common.interface';
import type { McpHttpServer } from '../harnesses/harnesses.interface';
import type { AgentPolicy } from '../harnesses/harnesses.types';
import type { CheckoutRequest } from '../projects/projects.types';
import type {
  InitEvent,
  LogKind,
  ResultEvent,
  RunFailureKind,
  RunStatus,
  StopReason,
} from './runs.types';
import type { RefusedFolder, SandboxReport } from '../sandbox/sandbox.types';
import type { MemberGrants } from '../policies/policies.types';
import type { WorkTenant } from '../tenants/tenants.types';

export interface LogEntry {
  kind: LogKind;
  message: string;
  nested?: boolean;
  detail?: string;
}

export interface RenderedPrompt {
  text: string;
  missing: string[];
}

export interface RenderInput {
  template: string;
  variables: Record<string, string | number>;
}

// A job as the run planner builds it: everything the Runner needs, except the run token, which the
// dispatch issues when the run starts. Plain data only: it can be written as JSON and read back on
// another machine, so it names the harness by its key, never by its adapter, and the projects of the
// run, never their paths.
export interface PlannedJob {
  runId: string;
  // The harness by its key: the Runner finds its CLI on its own machine (HarnessBinaries).
  harnessKey: string;
  model: string;
  timeoutMs: number;
  // The rendered prompt, with the placeholders of the Runner's paths left in (CHECKOUT_PLACEHOLDERS):
  // the Runner fills them from the working area it checks out.
  prompt: string;
  // What the agent may do, in no harness's words: the adapter on the Runner writes it in its own.
  policy: AgentPolicy;
  // Continues an earlier conversation of the harness instead of starting a new one.
  resumeSessionId: string | null;
  // What the run works on and the kind of working area it needs: the Runner's checkout resolves it.
  workspace: CheckoutRequest;
  // The hosts its commands never reach, when they run in a sandbox: its code host's (D87), and the
  // control plane's when it has a public name (D94).
  unreachableHosts: string[];
  // What its member's Policy grants its agent beyond its policy's MCP tools (D153): the commands run
  // outside the sandbox, the destinations its proxy lets through, the command secrets its Runner runs
  // before the harness. Their values are never in the job: the Runner reads them on its machine.
  memberPolicy: MemberGrants;
  secrets: PlannedJobSecrets;
  // Whose work it is (D175): its tenant's id and name, which the Runner only shows.
  tenant: WorkTenant | null;
}

// The job the Runner receives: the planned job, the run token of the run, and where the Runner's lines
// start in the run's log.
export interface RunJob extends PlannedJob {
  secrets: RunJobSecrets;
  // The last line the dispatch wrote in the run's log before the Runner's: the Runner numbers its own
  // lines after it, so that a line sent twice is stored once.
  logSeq: number;
}

// What crosses to the Runner that is a secret. It reaches the harness as it always has — the API key
// in the process environment, the MCP servers and the run token in the run's MCP config file — and
// is never logged.
interface PlannedJobSecrets {
  // The harness API key, when the harness does not use its own login.
  harnessApiKey: string | null;
  // The connectors' MCP servers, their credentials in the headers.
  mcpServers: Record<string, McpHttpServer>;
}

interface RunJobSecrets extends PlannedJobSecrets {
  // The token of the workflow MCP server, valid while the run is alive.
  runToken: string;
}

// A line of a run's log as a Runner reports it: numbered as the run's log stores it.
export interface RunLogLine extends LogEntry {
  seq: number;
}

// Where a Runner sends what a run prints while it runs.
export interface RunReporter {
  // A line of the run's log, in the order the harness printed it, numbered after the job's logSeq.
  log(line: RunLogLine): void;
  // The harness started its session: its conversation id and the MCP servers it loaded.
  init(event: InitEvent): void;
}

// What a Runner answers once the harness of a job has ended.
export interface RunnerResult {
  // The result event of the harness, the last one when it printed several.
  result: ResultEvent | null;
  // Why the run failed before its agent could decide: stopped, timed out, not started, no result.
  failure: string | null;
  // The same, as a kind of a closed set (D159): null when it did not fail before its agent decided.
  failureKind: RunFailureKind | null;
  // The conversation id of the harness, for the next turn to resume.
  sessionId: string | null;
  // Its sandbox and where its commands went (D133); null when the harness never ran, or its Runner
  // is older than this report.
  sandbox: SandboxReport | null;
  // The folders it was refused that its person may allow (D206).
  refusedFolders: readonly RefusedFolder[];
}

// Why a run failed before its agent could decide it: its words, and their kind (D159).
export interface RunFailure {
  message: string;
  kind: RunFailureKind;
}

// Why a run failed before its agent could decide it, in the order it is told.
export interface FailureFacts {
  stopReason: StopReason;
  // The MCP servers the harness loaded that the session was not given, nor hid.
  unknownServers: readonly string[];
  // The MCP servers the session was given that its harness did not load, each with its status, in
  // its harness's words (D182), and what its member does about them.
  missingServers: readonly string[];
  missingServersHelp: string;
  exit: ProcessExit;
  hasResult: boolean;
  lastStderr: string;
  timeoutMs: number;
}

export interface StatusFacts {
  failure: string | null;
  error: string | null;
}

export interface SummaryFacts {
  status: RunStatus;
  durationMs: number;
  result: ResultEvent | null;
  costUsd: number | null;
}

// A run a Runner holds, as its hello reports it: still running, or ended with its result not
// delivered yet. Its run token goes back to the API, which knew it only in memory.
export interface ReportedRun {
  runId: string;
  runToken: string;
}

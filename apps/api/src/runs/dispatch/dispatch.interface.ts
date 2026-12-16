import type { RefusedFolder, SandboxReport } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type {
  LogEntry,
  RunJob,
  RunLogLine,
  RunnerResult,
} from '@tillerly/runner/protocol/runs/runs.interface';
import type {
  ResultEvent,
  RunFailureKind,
  RunStatus,
} from '@tillerly/runner/protocol/runs/runs.types';
import type { PlannableRun } from '../runs.interface';
import type { RunPlan } from '../planning/planning.interface';
import type { RunFinishWrite } from '../runs.types';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { HeldState } from './dispatch.types';

// The dispatch's own shapes: the run it holds, the log it writes, how it concludes a run.

// How a run handed to the Runner ended, and what the dispatch records of it.
export interface Conclusion {
  run: PlannableRun;
  log: RunLog;
  startedAt: Date;
  report: RunnerResult;
}

// What the dispatch writes of a run it follows: how it ended, and whether its Runner is connected.
export interface RunRecording {
  conclude: (conclusion: Conclusion) => Promise<void>;
  unattended: (runId: string, reason: string | null) => void;
}

export interface FinishInput {
  run: PlannableRun;
  log: RunLog;
  startedAt: Date;
  result: ResultEvent | null;
  failure: string | null;
  failureKind: RunFailureKind | null;
  sandbox: SandboxReport | null;
  refusedFolders: readonly RefusedFolder[];
}

// How a run ended: its status, its error when it failed, and whether its outcome was written.
export interface RunEnding {
  status: RunStatus;
  error: string | null;
  // Why it failed, as a kind (D159): null when it succeeded.
  failureKind: RunFailureKind | null;
  // 'not_running' when the run was cancelled meanwhile: its outcome was not written.
  write: RunFinishWrite;
}

// A run the dispatch holds, from before it is started until its outcome is known: a Stop that arrives
// before the job reaches the Runner is heard here, and the job is never sent.
export interface HeldRun {
  state: HeldState;
  // Whose it is: what Stop now of a person reaches, in every tenant of theirs (D204).
  owner: OwnerRef;
  // Stops the run: on its owner's Runner, and before the job is sent if it is not yet.
  stop: () => void;
}

// A run the dispatch started: what it hands to the Runner, and what it holds meanwhile.
export interface StartedRun {
  run: PlannableRun;
  plan: RunPlan;
  log: RunLog;
  held: HeldRun;
  // The run's token, which the job carries to the Runner.
  token: string;
}

// A job handed to the Runner, and the log its lines go to.
export interface RunnerHandOff {
  job: RunJob;
  log: RunLog;
  // The run's owner: whose Runner runs it, and whose connectors its harness reports.
  owner: OwnerRef;
}

// The log of one run as its writer exposes it: lines appended in order, and the promise of the last.
export interface RunLog {
  // The last line appended or written so far.
  readonly lastSeq: number;
  // A line of the dispatch's own, after the last one.
  append(entry: LogEntry): void;
  // A batch a Runner numbered, stored when the promise resolves: each line written once, however often
  // it is sent.
  writeBatch(lines: readonly RunLogLine[]): Promise<void>;
  flush(): Promise<void>;
}

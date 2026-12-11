import type { PairedRunnerRef } from '../../runners/runners.interface';
import type { RunFollowing } from '../runs.interface';
import type { RunJob, RunnerResult } from '@tillerly/runner/protocol/runs/runs.interface';
import type {
  ReportedRunBody,
  RunnerCapability,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// What the API writes on the Runner's stream: a named event with its JSON data, or a comment (the
// keep-alive). The shape of Nest's MessageEvent.
export interface RunnerStreamEvent {
  type?: string;
  data?: object;
  comment?: string;
}

// The stream of a person's connected Runner, from GET /api/runner/events until it closes.
export interface RunnerStream {
  runner: PairedRunnerRef;
  push: (event: RunnerStreamEvent) => void;
  // Closes it from this side: its Runner was revoked.
  end: () => void;
  // Set by its hello: from then on jobs can be handed over.
  greeted: boolean;
  // What its hello said it has (D137): none until then.
  capabilities: readonly RunnerCapability[];
}

// A capability a job may need of its Runner (D137), and which jobs need it.
export interface RunCapabilityNeed {
  capability: RunnerCapability;
  neededBy: (job: RunJob) => boolean;
}

// A run the API follows on the Runner: where its reports go, and how its outcome is answered. It
// outlives a stream that closes, for RUNNER_RECONNECT_TOLERANCE_MS.
export interface Follower {
  // The person whose Runner holds it: only that Runner reports it.
  userId: string;
  report: RunFollowing;
  resolve: (result: RunnerResult) => void;
  reject: (error: Error) => void;
  // Until the Runner takes the job; null for a run it already held, or once taken.
  acceptTimer: NodeJS.Timeout | null;
  // The conversation id of its init, if one came: what an interrupted run still answers.
  sessionId: string | null;
}

// What a Runner's hello is sorted against: the runs it reports, the runs this process follows, and
// the runs this process ended while no Runner was there to hear it.
export interface HelloRunsFacts {
  reported: ReportedRunBody[];
  followed: ReadonlySet<string>;
  released: ReadonlySet<string>;
}

// A hello's runs, sorted: what the API does with each.
export interface HelloRuns {
  // Followed here, not reported: they end, the Runner no longer holds them.
  lost: string[];
  // Followed here and reported: the Runner is back within the tolerance period.
  takenUp: string[];
  // Ended here while the Runner was away, and reported: the Runner is told to stop them.
  stopped: string[];
  // Neither followed nor ended here: the runs of an earlier process of the API, for the listener.
  unknown: ReportedRunBody[];
}

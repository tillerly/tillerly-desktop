import type { RunLogLine } from '../protocol/runs/runs.interface';
import type { InitEvent } from '../protocol/runs/runs.types';
import type { RunnerResultBody } from '../protocol/runs/remote-runner/remote-runner.types';
import type { PermissionAsked } from '../protocol/policies/policies.types';
import type { RUN_REPORTS } from '../protocol/runs/remote-runner/remote-runner.constants';
import type { z } from 'zod';
import type { runnerRefusalSchema } from '../protocol/runs/remote-runner/remote-runner.validators';

// What the Runner tells the API of a run, in the order it happened: a Permission request its session
// asks among them (D154).
export type OutboxMessage =
  | { kind: 'accepted' }
  | { kind: 'log'; line: RunLogLine }
  | { kind: 'init'; event: InitEvent }
  | { kind: 'permission'; asked: PermissionAsked }
  | { kind: 'result'; body: RunnerResultBody };

// What the Runner reports of a run: it took the job, lines of its log, its start, a Permission request,
// its result.
export type RunReport = keyof typeof RUN_REPORTS;

// What became of a report: taken, the run is unknown to the API, refused for good, or to send again.
export type PostOutcome = 'delivered' | 'unknown_run' | 'rejected' | 'failed';

// What the outbox tells the Runner of a run: its result was taken, or the API follows no such run.
export type OutboxEnding = 'delivered' | 'unknown';

// What the API answers a request it refuses: its code and its message (runnerRefusalSchema).
export type RunnerRefusal = z.infer<typeof runnerRefusalSchema>;

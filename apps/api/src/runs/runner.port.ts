import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { RunnerWait } from '../runners/runners.interface';
import type { RunFollowing, RunnerArrival } from './runs.interface';
import type { RunJob, RunnerResult } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunnerChangeListener, RunnerConnectListener } from './runs.types';

// Where the harness of a run runs: the port between the dispatch, which owns the run's row, its token
// and its outcome, and the machine that holds the code and the harness login. It receives a job —
// plain data, never a live object — and reports back what the harness printed and how it ended.
// RemoteRunner hands it to the Runner process over its connection (Server-Sent Events and JSON
// POSTs). Each person has their own Runner (D6, D55, D175), serving every tenant of theirs: a run goes to
// the Runner of its owner's person, and only theirs.
export abstract class Runner {
  // Runs the job on its owner's Runner to its end: writes the run's files, starts the harness,
  // reports its log lines and its start as they come, and answers its result. Rejects when the job
  // could not be started.
  abstract run(owner: OwnerRef, job: RunJob, report: RunFollowing): Promise<RunnerResult>;

  // Follows a run its owner's Runner already holds, from a process of the service that did not hand
  // it the job (the API restarted): its reports from now on, and its result.
  abstract resume(owner: OwnerRef, runId: string, report: RunFollowing): Promise<RunnerResult>;

  // Stops the harness of a run, and what it started. False when this side follows no such run.
  abstract cancel(owner: OwnerRef, runId: string): Promise<boolean>;

  // Tells the Runner that arrived to stop a run it reported and no longer has to run (an earlier
  // process ended it).
  abstract stopReported(arrival: RunnerArrival, runId: string): void;

  // Why no job of the member can be handed over now: where their Runner is, and the reason phrased as
  // what must be fixed and naming the member, whom every member of the organization may read it as;
  // null when one can (D150).
  abstract waitOf(owner: OwnerRef): Promise<RunnerWait | null>;

  // How long, after the service started, the runs a member's Runner may still hold wait for it.
  abstract waitAtStart(owner: OwnerRef): Promise<number>;

  // Called each time a person's Runner connects, with their members and the runs it still holds: the
  // Runner is told nothing more until the listener is done, and its jobs wait until then.
  abstract onConnect(listener: RunnerConnectListener): void;

  // Called, for each member of the person, each time their Runner is paired or revoked, or its stream
  // closes: what made their runs wait may have changed (D150).
  abstract onChange(listener: RunnerChangeListener): void;
}

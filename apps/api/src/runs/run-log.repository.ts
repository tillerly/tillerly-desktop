import type { RunLogLine } from '@tillerly/runner/protocol/runs/runs.interface';
import type { ExpiredLogs } from './retention/retention.interface';

// The lines of a run's log, in the order the harness printed them.
export abstract class RunLogRepository {
  // Writes each line at its number once, in one statement: a line sent again by a Runner is left as it
  // was stored (D122).
  abstract appendMany(runId: string, lines: readonly RunLogLine[]): Promise<void>;

  // The number of the last line stored; 0 for none.
  abstract lastSeq(runId: string): Promise<number>;

  // Deletes the log of a run of the organization once it is removed from the Triage page, in the
  // transaction open in the call: a run not removed keeps its lines.
  abstract removeOfRemoved(tenantId: string, runId: string): Promise<void>;

  // Deletes one batch of an organization's expired logs (D119) and marks their runs, in one
  // transaction: the runs that finished before the date, whose log is still there, oldest first. How
  // many runs it marked: a full batch may have left others.
  abstract removeExpired(expired: ExpiredLogs): Promise<number>;
}

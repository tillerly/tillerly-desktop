import { Logger } from '@nestjs/common';
import type { ErrorUtils } from '../../common/utils/error.utils';
import type { RunLogRepository } from '../run-log.repository';
import type { LogEntry, RunLogLine } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunLog } from './dispatch.interface';

// Writes the lines of one run: the dispatch's own in order, one write at a time, without blocking the
// process output; a Runner's batch in one write, awaited by its report.
// One per execution of a run, built by RunLogsService: it holds the run's sequence. The dispatch's own
// lines take the next number; a Runner's lines come numbered, and are written at that number once.
// A writer reopened by another process of the service starts after the last line stored.
export class RunLogWriter implements RunLog {
  private readonly logger = new Logger('RunLogWriter');
  private seq = 0;
  private chain: Promise<void>;

  constructor(
    private readonly logs: RunLogRepository,
    private readonly errors: ErrorUtils,
    private readonly runId: string,
    // The number of the last line already stored, for a run the writer did not start.
    stored: Promise<number> = Promise.resolve(0),
  ) {
    this.chain = stored
      .then((last) => {
        this.seq = Math.max(this.seq, last);
      })
      .catch((error: unknown) => this.failed('the last line', error));
  }

  get lastSeq(): number {
    return this.seq;
  }

  append(entry: LogEntry): void {
    this.seq += 1;
    this.store(this.seq, entry);
  }

  // A Runner's numbered batch, stored at once in one statement (D122), apart from the dispatch's own
  // chain: its numbers are the Runner's. Its failure is the caller's, who answers the Runner so that it
  // sends the batch again.
  writeBatch(lines: readonly RunLogLine[]): Promise<void> {
    this.seq = Math.max(this.seq, ...lines.map((line) => line.seq));
    return this.logs.appendMany(this.runId, lines);
  }

  // Once the dispatch's lines written so far are stored, or skipped. A reopened writer has read the
  // last line stored by then: the dispatch's lines appended afterwards follow it.
  flush(): Promise<void> {
    return this.chain;
  }

  private store(seq: number, entry: LogEntry): void {
    this.chain = this.chain
      .then(() => this.logs.appendMany(this.runId, [{ seq, ...entry }]))
      .catch((error: unknown) => this.failed(`line ${seq}`, error));
  }

  private failed(what: string, error: unknown): void {
    this.logger.error(
      `Could not store ${what} of run ${this.runId}: ${this.errors.messageOf(error)}`,
    );
  }
}

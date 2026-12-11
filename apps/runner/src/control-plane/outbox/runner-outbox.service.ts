import { Injectable, Logger } from '@nestjs/common';
import { Subject } from 'rxjs';
import {
  RUNNER_LINE_MAX_CHARS,
  RUNNER_LOG_BATCH_BYTES,
  RUNNER_LOG_BATCH_LINES,
} from '../../protocol/runs/remote-runner/remote-runner.constants';
import { TextUtils } from '../../common/utils/text.utils';
import type { RunLogLine } from '../../protocol/runs/runs.interface';
import { ControlPlane } from '../control-plane.port';
import { REPORT_RETRY_MS } from '../control-plane.constants';
import { PauseUtils } from '../../common/utils/pause.utils';
import type { OutboxBatch, OutboxItem, OutboxSettlement } from '../control-plane.interface';
import type { PostOutcome } from '../control-plane.types';

// What the Runner tells the API of its runs, in the order it happened: a job taken, its log lines,
// its start, a Permission request its session asks (D154), its result. Kept while the API cannot be reached — it restarts, in watch mode — and sent
// once the Runner's hello is answered again. Every line carries its number, so that a line sent twice
// (its answer lost in a restart) is stored once.
@Injectable()
export class RunnerOutboxService {
  private readonly logger = new Logger('RunnerOutbox');
  private readonly queue: OutboxItem[] = [];
  private online = false;
  private draining = false;
  // A run the outbox is done with: its result was taken, or the API follows no such run.
  readonly settled = new Subject<OutboxSettlement>();
  // The queue changed: what the journal keeps (RunnerJournalService).
  readonly changed = new Subject<void>();

  // What the API answered, the batch it was about.
  private readonly outcomes: Record<PostOutcome, (batch: OutboxBatch) => Promise<void>> = {
    delivered: (batch) => {
      this.queue.splice(0, batch.size);
      this.changed.next();
      this.settleIf(batch.final, { runId: batch.runId, ending: 'delivered' });
      return Promise.resolve();
    },
    unknown_run: (batch) => {
      this.forget(batch.runId);
      this.settled.next({ runId: batch.runId, ending: 'unknown' });
      return Promise.resolve();
    },
    rejected: (batch) => {
      this.logger.error(
        `The API refused a report of run ${batch.runId} (${batch.report}): dropped`,
      );
      return this.outcomes.delivered(batch);
    },
    failed: () => this.pause.for(REPORT_RETRY_MS),
  };

  constructor(
    private readonly api: ControlPlane,
    private readonly pause: PauseUtils,
    private readonly text: TextUtils,
  ) {}

  push(item: OutboxItem): void {
    this.queue.push(item);
    this.changed.next();
    void this.drain();
  }

  // What the last Runner process left unsent (the journal), before anything new: sent once a hello
  // is answered, as any report.
  restore(items: readonly OutboxItem[]): void {
    this.queue.unshift(...items);
  }

  // A line of a run's log, a message too long for the API's bodies cut.
  pushLine(runId: string, line: RunLogLine): void {
    this.push({ runId, message: { kind: 'log', line: this.bounded(line) } });
  }

  // The Runner's hello was answered: what waited is sent, in order.
  goOnline(): void {
    this.online = true;
    void this.drain();
  }

  goOffline(): void {
    this.online = false;
  }

  // What waits for the API, for a hello to report and a test to read.
  get pending(): readonly OutboxItem[] {
    return this.queue;
  }

  private async drain(): Promise<void> {
    if (this.draining || !this.online) {
      return;
    }
    this.draining = true;
    try {
      while (this.online && this.queue.length > 0) {
        const batch = this.nextBatch();
        await this.outcomes[await this.api.report(batch.runId, batch.report, batch.body)](batch);
      }
    } finally {
      this.draining = false;
    }
  }

  // The first message of the queue; for log lines, the lines of the same run after it, as many as a
  // body takes.
  private nextBatch(): OutboxBatch {
    const [head] = this.queue;
    const runId = head?.runId ?? '';
    switch (head?.message.kind) {
      case 'log': {
        const lines = this.linesFrom(runId);
        return {
          runId,
          report: 'logs',
          body: { lines },
          size: lines.length,
          final: false,
        };
      }
      case 'init':
        return {
          runId,
          report: 'init',
          body: head.message.event,
          size: 1,
          final: false,
        };
      // Sent twice — its answer lost in a restart —, it is stored once: by its id.
      case 'permission':
        return {
          runId,
          report: 'permissions',
          body: head.message.asked,
          size: 1,
          final: false,
        };
      case 'result':
        return {
          runId,
          report: 'result',
          body: head.message.body,
          size: 1,
          final: true,
        };
      // 'accepted': the job was taken.
      default:
        return { runId, report: 'accepted', body: {}, size: 1, final: false };
    }
  }

  private linesFrom(runId: string): RunLogLine[] {
    const lines: RunLogLine[] = [];
    let bytes = 0;
    for (const { runId: owner, message } of this.queue) {
      if (owner !== runId || message.kind !== 'log' || lines.length >= RUNNER_LOG_BATCH_LINES) {
        break;
      }
      const size = Buffer.byteLength(JSON.stringify(message.line));
      if (lines.length > 0 && bytes + size > RUNNER_LOG_BATCH_BYTES) {
        break;
      }
      lines.push(message.line);
      bytes += size;
    }
    return lines;
  }

  private forget(runId: string): void {
    const kept = this.queue.filter((item) => item.runId !== runId);
    this.queue.splice(0, this.queue.length, ...kept);
    this.changed.next();
  }

  private settleIf(final: boolean, settlement: OutboxSettlement): void {
    if (final) {
      this.settled.next(settlement);
    }
  }

  private bounded(line: RunLogLine): RunLogLine {
    return { ...line, message: this.text.cut(line.message, RUNNER_LINE_MAX_CHARS) };
  }
}

import { Inject, Injectable, Logger } from '@nestjs/common';
import { JsonFileService } from '../../common/json-file.service';
import { ErrorUtils } from '../../common/utils/error.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { RUNNER_JOURNAL_WRITE_MS } from '../control-plane.constants';
import type { RunnerJournal } from '../control-plane.interface';
import { runnerJournalSchema } from '../control-plane.validators';

// The Runner's journal (<dataDir>/runner/journal.json, 0600: it holds run tokens): the runs it holds
// and the reports the API has not taken yet, written as they change. A Runner that dies before the
// API took a run's result sends it after its restart, and the run ends as it did. Only a run whose
// result is written comes back: one whose session died with the Runner cannot be followed again, so
// it is left out of the hello and the API ends it interrupted, as before.
@Injectable()
export class RunnerJournalService {
  private readonly logger = new Logger('RunnerJournal');
  private latest: RunnerJournal | null = null;
  private timer: NodeJS.Timeout | null = null;
  private closed = false;

  constructor(
    private readonly files: JsonFileService,
    private readonly errors: ErrorUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  // What the last Runner process left: its finished runs and their reports.
  restore(): RunnerJournal {
    const kept = this.files.read(this.config.journalPath, runnerJournalSchema) ?? {
      held: [],
      items: [],
    };
    const finished = new Set(
      kept.items.flatMap((item) => (item.message.kind === 'result' ? [item.runId] : [])),
    );
    const dropped = new Set(kept.held.map((run) => run.runId).filter((id) => !finished.has(id)));
    if (dropped.size > 0) {
      this.logger.warn(`${dropped.size} run(s) ended with the last Runner process: not restored`);
    }
    return {
      held: kept.held.filter((run) => finished.has(run.runId)),
      items: kept.items.filter((item) => finished.has(item.runId)),
    };
  }

  // The journal as it is now, written within RUNNER_JOURNAL_WRITE_MS.
  save(journal: RunnerJournal): void {
    this.latest = journal;
    if (this.closed || this.timer) {
      return;
    }
    this.timer = setTimeout(() => void this.flush(), RUNNER_JOURNAL_WRITE_MS);
  }

  // The Runner stops: the journal as it is now is written, and nothing after — the sessions its
  // stop kills report a result that is not theirs to keep.
  async close(journal: RunnerJournal): Promise<void> {
    this.latest = journal;
    await this.flush();
    this.closed = true;
  }

  private async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const journal = this.latest;
    if (this.closed || !journal) {
      return;
    }
    await this.files
      .write(this.config.journalPath, journal)
      .catch((error: unknown) =>
        this.logger.error(`The journal could not be written: ${this.errors.messageOf(error)}`),
      );
  }
}

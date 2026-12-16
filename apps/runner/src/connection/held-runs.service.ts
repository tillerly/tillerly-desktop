import { Injectable, Logger } from '@nestjs/common';
import { ErrorUtils } from '../common/utils/error.utils';
import type { ReportedRun, RunJob, RunReporter } from '../protocol/runs/runs.interface';
import type { RunnerJournal } from '../control-plane/control-plane.interface';
import type { OutboxEnding } from '../control-plane/control-plane.types';
import { RunnerJournalService } from '../control-plane/outbox/runner-journal.service';
import { RunnerOutboxService } from '../control-plane/outbox/runner-outbox.service';
import { LocalRunner } from '../sessions/local-runner.service';
import { RefusedFoldersUtils } from '../sessions/utils/refused-folders.utils';
import { RunnerWorktreesService } from '../worktrees/runner-worktrees.service';
import { JobTenantUtils } from './utils/job-tenant.utils';

// The runs this Runner took whose result the API has not received yet — what a hello reports, with
// their run tokens — and its journal of them and of the outbox (<dataDir>/runner/journal.json). A job
// taken is told to the API at once, runs with LocalRunner, and its reports and its result go through
// the outbox; a run whose result the API took, or that the API follows no more, is released.
@Injectable()
export class HeldRunsService {
  private readonly logger = new Logger('Runner');
  // The runs taken whose result the API has not received yet: what a hello reports.
  private readonly held = new Map<string, ReportedRun>();

  private readonly endings: Record<OutboxEnding, (runId: string) => void> = {
    delivered: (runId) => this.release(runId),
    // The API follows no such run (it was interrupted meanwhile): it stops here too.
    unknown: (runId) => {
      this.release(runId);
      this.runner.cancel(runId);
    },
  };

  constructor(
    private readonly runner: LocalRunner,
    private readonly outbox: RunnerOutboxService,
    private readonly journal: RunnerJournalService,
    private readonly worktrees: RunnerWorktreesService,
    private readonly errors: ErrorUtils,
    private readonly tenants: JobTenantUtils,
    private readonly refused: RefusedFoldersUtils,
  ) {}

  // What the last Runner process left — its finished runs whose result the API had not taken — is
  // held again, its reports first in the outbox, before anything new; from then on the journal
  // follows the outbox.
  restore(): void {
    const restored = this.journal.restore();
    restored.held.forEach((run) => this.held.set(run.runId, run));
    this.outbox.restore(restored.items);
    this.outbox.settled.subscribe(({ runId, ending }) => this.endings[ending](runId));
    this.outbox.changed.subscribe(() => this.journal.save(this.journalNow()));
  }

  // The Runner stops: the journal as it is now is written, and nothing after.
  close(): Promise<void> {
    return this.journal.close(this.journalNow());
  }

  // The runs held now: what a hello reports, and a test reads.
  runs(): ReportedRun[] {
    return [...this.held.values()];
  }

  count(): number {
    return this.held.size;
  }

  // A job taken: the API is told at once, the harness starts, and its reports and its result go
  // through the outbox.
  take(job: RunJob): void {
    const runId = job.runId;
    this.held.set(runId, { runId, runToken: job.secrets.runToken });
    this.outbox.push({ runId, message: { kind: 'accepted' } });
    this.logger.log(
      `Run ${runId}${this.tenants.ofJob(job.tenant)}: ${job.harnessKey} with ${job.model}`,
    );
    void this.runner
      .run(job, this.reporterOf(runId))
      .then(
        (result) =>
          this.outbox.push({
            runId,
            message: {
              kind: 'result',
              body: {
                ended: 'finished',
                result: result.result,
                failure: result.failure,
                failureKind: result.failureKind,
                sessionId: result.sessionId,
                sandbox: result.sandbox,
                refusedFolders: Array.from(result.refusedFolders),
              },
            },
          }),
        (error: unknown) =>
          this.outbox.push({
            runId,
            message: {
              kind: 'result',
              body: {
                ended: 'not_started',
                reason: this.errors.messageOf(error),
                refusedFolders: this.refused.ofFailure(error),
              },
            },
          }),
      )
      // A session that ended may have made, or removed, a ticket's repository.
      .finally(() => this.worktrees.send());
  }

  // A job this Runner could not read (D137): never taken nor held, its run told at once that it
  // did not start, and why, through the outbox like any result.
  refuse(runId: string, reason: string): void {
    this.logger.warn(`Run ${runId}: not started, ${reason}`);
    this.outbox.push({
      runId,
      message: { kind: 'result', body: { ended: 'not_started', reason, refusedFolders: [] } },
    });
  }

  // Every run held is stopped: the control plane revoked this Runner, and ended them already.
  cancelAll(): void {
    [...this.held.keys()].forEach((runId) => this.runner.cancel(runId));
  }

  private release(runId: string): void {
    this.held.delete(runId);
    this.journal.save(this.journalNow());
  }

  private journalNow(): RunnerJournal {
    return { held: this.runs(), items: [...this.outbox.pending] };
  }

  private reporterOf(runId: string): RunReporter {
    return {
      log: (line) => this.outbox.pushLine(runId, line),
      init: (event) => this.outbox.push({ runId, message: { kind: 'init', event } }),
    };
  }
}

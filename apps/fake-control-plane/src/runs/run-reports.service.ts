import type {
  RunnerInitBody,
  RunnerLogsBody,
  RunnerResultBody,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { CaseTable } from '../common/utils/cases.types';
import type { CasesUtils } from '../common/utils/cases.utils';
import type { NotificationsService } from '../runner/notifications.service';
import type { AcmeWorld } from '../world/acme-world';
import type { RunsBuilders } from './runs.builders';
import type { LocatedRun } from './runs.interface';
import type { RunsService } from './runs.service';

// What a Runner reports of a run its person holds (D172), so that the run's page shows its log and its
// result: accepted (running), its lines, its harness's start, and how it ended — succeeded, or failed
// with its failure, or not started with why; a failed session told to the person's Runner app
// (session_failed, D158).
export class RunReportsService {
  // How a run that ran to the end ended, by its Runner's report.
  private readonly endings: CaseTable<RunnerResultBody, 'ended', LocatedRun, void> = {
    finished: (body, located) => {
      const failed = body.failure !== null || body.result === null || body.result.isError;
      const status = failed ? 'failed' : 'succeeded';
      this.runs.moved(located, status, (detail) =>
        this.builders.finishedOf(detail, {
          status,
          failure: body.failure,
          result: body.result,
          at: this.world.now(),
        }),
      );
    },
    not_started: (body, located) =>
      this.runs.moved(located, 'failed', (detail) =>
        this.builders.endedOf(detail, {
          status: 'failed',
          error: body.reason,
          at: this.world.now(),
        }),
      ),
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly runs: RunsService,
    private readonly builders: RunsBuilders,
    private readonly notifications: NotificationsService,
    private readonly cases: CasesUtils,
  ) {}

  accepted(userId: string, runId: string): void {
    this.runs.moved(this.runs.located(userId, runId), 'running', (detail) =>
      this.builders.startedOf(detail, this.world.now()),
    );
  }

  logs(userId: string, runId: string, body: RunnerLogsBody): void {
    const located = this.runs.located(userId, runId);
    const lines = body.lines.map((line) =>
      this.builders.logLineOf({
        seq: line.seq,
        kind: line.kind,
        nested: line.nested ?? false,
        message: line.message,
        detail: line.detail ?? null,
      }),
    );
    const kept = located.run.logs.filter((line) => !lines.some((sent) => sent.seq === line.seq));
    this.runs.rewritten(
      located,
      located.run.detail,
      kept.concat(lines).sort((first, second) => first.seq - second.seq),
    );
  }

  init(userId: string, runId: string, body: RunnerInitBody): void {
    const located = this.runs.located(userId, runId);
    this.runs.rewritten(
      located,
      this.builders.initOf(located.run.detail, body.model ?? null),
      located.run.logs,
    );
  }

  result(userId: string, runId: string, body: RunnerResultBody): void {
    const located = this.runs.located(userId, runId);
    this.cases.handle(this.endings, 'ended', body, located);
    this.notifications.ended(
      userId,
      this.runs.located(userId, runId).run.detail,
      this.world.workTenantOf(located.tenantId),
    );
  }
}

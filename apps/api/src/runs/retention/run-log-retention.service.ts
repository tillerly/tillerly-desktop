import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PeriodicJob } from '../../common/periodic-job';
import { ErrorUtils } from '../../common/utils/error.utils';
import type { LogRetention } from '../../tenant-settings/tenant-settings.interface';
import { TenantSettingsQueriesService } from '../../tenant-settings/tenant-settings-queries.service';
import { TenantLoopUtils } from '../../tenancy/utils/tenant-loop.utils';
import { RunLogRepository } from '../run-log.repository';
import { RUN_LOG_RETENTION_MS } from './retention.constants';
import { LogRetentionUtils } from './utils/log-retention.utils';

// The log retention (D119): every hour, the logs of the runs that finished more than their
// organization's retention ago are deleted, one organization at a time, a batch at a time until none
// is left; each run keeps its row, marked with when its log went. Every organization has a retention,
// so every one is asked: a query on the index of its finished runs, which finds nothing when nothing
// expired. A batch deletes only logs still there, so a tick run twice deletes nothing the second time.
@Injectable()
export class RunLogRetentionService extends PeriodicJob {
  private readonly logger = new Logger('RunLogRetentionService');

  constructor(
    private readonly settings: TenantSettingsQueriesService,
    private readonly runLogs: RunLogRepository,
    private readonly retention: LogRetentionUtils,
    private readonly tenants: TenantLoopUtils,
    private readonly errors: ErrorUtils,
  ) {
    super();
  }

  @Interval('run-log-retention', RUN_LOG_RETENTION_MS)
  expire(): Promise<void> {
    return this.runTick();
  }

  protected async runStep(): Promise<void> {
    const now = new Date();
    await this.tenants.each(
      await this.settings.logRetentions(),
      (retention) => this.expireOf(retention, now),
      (error, { tenantId }) =>
        this.logger.error(`run-log-retention: ${tenantId}: ${this.errors.messageOf(error)}`),
    );
  }

  protected onTickFailed(error: unknown): void {
    this.logger.error(`run-log-retention: ${this.errors.messageOf(error)}`);
  }

  // Batch after batch: a full batch may have left others behind it.
  private async expireOf(retention: LogRetention, now: Date): Promise<void> {
    const expired = this.retention.expiredOf(retention, now);
    let deleted: number;
    do {
      deleted = await this.runLogs.removeExpired(expired);
    } while (deleted === expired.limit);
  }
}

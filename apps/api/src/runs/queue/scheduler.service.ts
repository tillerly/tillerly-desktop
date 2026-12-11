import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PeriodicJob } from '../../common/periodic-job';
import { HOUR_MS } from '../../common/common.constants';
import { ErrorUtils } from '../../common/utils/error.utils';
import { TriageScheduleQueriesService } from '../../triage-schedules/triage-schedule-queries.service';
import { RunQueueService } from './run-queue.service';
import { RunDispatchLoopService } from './run-dispatch-loop.service';
import { TRIAGE_ACTOR } from '../../projects/projects.constants';
import { SCHEDULER_MS } from './queue.constants';
import { TenantLoopUtils } from '../../tenancy/utils/tenant-loop.utils';
import type { TenantRef } from '../../tenancy/tenancy.interface';

// Queues the triages of the members' schedules when they are due (D39), and retries the queued runs
// that were waiting for something. A schedule due while its project's triage is queued or running
// queues nothing (one at a time, runs_one_active_per_slot_key) and waits its next interval.
@Injectable()
export class SchedulerService extends PeriodicJob {
  private readonly logger = new Logger('SchedulerService');

  constructor(
    private readonly triageSchedules: TriageScheduleQueriesService,
    private readonly queue: RunQueueService,
    private readonly loop: RunDispatchLoopService,
    private readonly tenants: TenantLoopUtils,
    private readonly errors: ErrorUtils,
  ) {
    super();
  }

  @Interval('scheduler', SCHEDULER_MS)
  tick(): Promise<void> {
    return this.runTick();
  }

  protected async runStep(): Promise<void> {
    await this.queueDue(new Date());
    await this.loop.dispatch();
  }

  protected onTickFailed(error: unknown): void {
    this.logger.error(`Tick failed: ${this.errors.messageOf(error)}`);
  }

  // One organization with work at a time: one that fails is logged, and the next still queues.
  private async queueDue(now: Date): Promise<void> {
    await this.tenants.each(
      await this.triageSchedules.tenantsWithDueTriages(now),
      (tenant) => this.queueDueOf(tenant, now),
      (error, { tenantId }) =>
        this.logger.error(`Tick failed in ${tenantId}: ${this.errors.messageOf(error)}`),
    );
  }

  private async queueDueOf(tenant: TenantRef, now: Date): Promise<void> {
    for (const schedule of await this.triageSchedules.dueTriages(tenant, now)) {
      const queued = await this.queue.enqueue({
        owner: schedule.owner,
        projectId: schedule.projectId,
        actorType: TRIAGE_ACTOR,
        trigger: 'schedule',
      });
      await this.triageSchedules.scheduleNext(
        tenant,
        schedule.id,
        new Date(now.getTime() + schedule.intervalHours * HOUR_MS),
      );
      this.logger.log(
        `The triage of ${schedule.projectName}, on a schedule: ${queued.length} queued`,
      );
    }
  }
}

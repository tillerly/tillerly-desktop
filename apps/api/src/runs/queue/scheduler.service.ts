import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { HOUR_MS } from '../../common/common.constants';
import { ErrorUtils } from '../../common/utils/error.utils';
import { TriageScheduleQueriesService } from '../../triage-schedules/triage-schedule-queries.service';
import { RunQueueService } from './run-queue.service';
import { RunDispatchLoopService } from './run-dispatch-loop.service';
import { TRIAGE_ACTOR } from '../../projects/projects.constants';
import { SCHEDULER, SCHEDULER_MS } from './queue.constants';
import { TenantPeriodicJob } from '../../tenancy/tenant-periodic-job';
import type { TenantRef } from '../../tenancy/tenancy.interface';

// Queues the triages of the members' schedules when they are due (D39), and retries the queued runs
// that were waiting for something. A schedule due while its project's triage is queued or running
// queues nothing (one at a time, runs_one_active_per_slot_key) and waits its next interval.
@Injectable()
export class SchedulerService extends TenantPeriodicJob {
  protected readonly loopName = SCHEDULER;
  protected readonly logger = new Logger('SchedulerService');

  constructor(
    private readonly triageSchedules: TriageScheduleQueriesService,
    private readonly queue: RunQueueService,
    private readonly loop: RunDispatchLoopService,
    private readonly errors: ErrorUtils,
  ) {
    super();
  }

  @Interval(SCHEDULER, SCHEDULER_MS)
  tick(): Promise<void> {
    return this.runTick();
  }

  // The organizations' due triages, then the queued runs dispatched again.
  protected override async runStep(): Promise<void> {
    await super.runStep();
    await this.loop.dispatch();
  }

  protected tenantsWithWork(now: Date): Promise<TenantRef[]> {
    return this.triageSchedules.tenantsWithDueTriages(now);
  }

  protected causeOf(error: unknown): string {
    return this.errors.messageOf(error);
  }

  protected async runIn(tenant: TenantRef, now: Date): Promise<void> {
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

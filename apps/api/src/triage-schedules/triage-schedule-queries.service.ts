import { Injectable } from '@nestjs/common';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { TriageScheduleRepository } from './triage-schedule.repository';
import type { DueTriage } from './triage-schedules.interface';
import type { TriageWindowHours } from './triage-schedules.types';
import { ScheduleUtils } from './utils/schedule.utils';

// What the other modules ask of the members' triage schedules (D39): the scheduler, the schedules
// due and their next run; a deactivation, every schedule of the member off; the run planner, how far
// back a triage reads. A module never reads another's repository, so the reads are gathered here.
@Injectable()
export class TriageScheduleQueriesService {
  constructor(
    private readonly schedules: TriageScheduleRepository,
    private readonly schedule: ScheduleUtils,
  ) {}

  async tenantsWithDueTriages(now: Date): Promise<TenantRef[]> {
    return this.schedules.tenantsWithDue(now);
  }

  async dueTriages(tenant: TenantRef, now: Date): Promise<DueTriage[]> {
    return this.schedules.due(tenant, now);
  }

  async scheduleNext(tenant: TenantRef, scheduleId: string, at: Date): Promise<void> {
    await this.schedules.scheduleNext(tenant, scheduleId, at);
  }

  // A member deactivated triages nothing, in the transaction open in the call.
  async turnOffTriagesOf(owner: OwnerRef): Promise<void> {
    await this.schedules.turnOffTriagesOf(owner);
  }

  // How far back the member's triage of a project reads, at most: on its schedule and by hand.
  async triageWindowOf(owner: OwnerRef, projectId: string): Promise<TriageWindowHours> {
    return this.schedule.windowOf(await this.schedules.find(owner, projectId));
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import {
  dueSelect,
  dueTenantSelect,
  TriageScheduleMapper,
  triageScheduleSelect,
} from '../triage-schedule.mapper';
import { TriageScheduleRepository } from '../triage-schedule.repository';
import type { DueTriage, TriageScheduleRecord } from '../triage-schedules.interface';
import { dueScheduleWhere } from './prisma-triage-schedule.queries';

// The Prisma TriageScheduleRepository: the organizations with a schedule due (on the schedules'
// `(enabled, next_run_at)` index), the schedules due in one, a schedule's next run, a member's
// schedules turned off, and their schedule of a project.
//
// `turnOffTriagesOf` writes through the transaction open in the call (a deactivation's); `find`
// answers `null` when the member has no schedule of the project.
@Injectable()
export class PrismaTriageScheduleRepository extends TriageScheduleRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: TriageScheduleMapper,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  // Read on the schedules' (enabled, next_run_at) index: as long as the triages due.
  async tenantsWithDue(now: Date): Promise<TenantRef[]> {
    const rows = await this.prisma.triageSchedule.findMany({
      where: dueScheduleWhere(now),
      select: dueTenantSelect,
    });
    return this.mapper.toTenants(rows);
  }

  async due({ tenantId }: TenantRef, now: Date): Promise<DueTriage[]> {
    const rows = await this.prisma.triageSchedule.findMany({
      where: dueScheduleWhere(now, { tenantId }),
      select: dueSelect,
    });
    return rows.map((row) => this.mapper.toDue(row));
  }

  async scheduleNext({ tenantId }: TenantRef, scheduleId: string, at: Date): Promise<void> {
    await this.prisma.triageSchedule.update({
      where: { id: scheduleId, project: { tenantId } },
      data: { nextRunAt: at },
    });
  }

  async turnOffTriagesOf({ tenantId, memberId }: OwnerRef): Promise<void> {
    await this.transactions.client().triageSchedule.updateMany({
      where: { memberId, project: { tenantId } },
      data: { enabled: false, nextRunAt: null },
    });
  }

  async find({ memberId }: OwnerRef, projectId: string): Promise<TriageScheduleRecord | null> {
    const row = await this.prisma.triageSchedule.findUnique({
      where: { projectId_memberId: { projectId, memberId } },
      select: triageScheduleSelect,
    });
    return row && this.mapper.toRecord(row);
  }
}

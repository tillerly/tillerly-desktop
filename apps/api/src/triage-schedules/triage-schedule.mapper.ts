import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { TenantRef } from '../tenancy/tenancy.interface';
import type { DueTriage, TriageScheduleRecord } from './triage-schedules.interface';
import { storedTriageWindowHoursSchema } from './triage-schedules.validators';
import type {
  DueRow,
  DueTenantRow,
  TriageScheduleRow,
} from './prisma/prisma-triage-schedule.types';

// The members' triage schedules (D39) as the code reads them: a member's schedule of a project, the
// schedules due with their owner, and the organizations the scheduler runs them in.
//
// A member's schedule of a project: what the scheduler, a triage's window and the project's view read
// (Workspace's listing joins it with this select).
export const triageScheduleSelect = {
  id: true,
  enabled: true,
  intervalHours: true,
  maxWindowHours: true,
  nextRunAt: true,
} satisfies Prisma.TriageScheduleSelect;

export const dueSelect = {
  id: true,
  projectId: true,
  memberId: true,
  intervalHours: true,
  project: { select: { name: true } },
  member: { select: { tenantId: true } },
} satisfies Prisma.TriageScheduleSelect;

// The organization of a due schedule: what the scheduler runs in.
export const dueTenantSelect = {
  project: { select: { tenantId: true } },
} satisfies Prisma.TriageScheduleSelect;

@Injectable()
export class TriageScheduleMapper {
  toRecord(row: TriageScheduleRow): TriageScheduleRecord {
    return { ...row, maxWindowHours: storedTriageWindowHoursSchema.parse(row.maxWindowHours) };
  }

  toDue(row: DueRow): DueTriage {
    return {
      id: row.id,
      projectId: row.projectId,
      projectName: row.project.name,
      owner: { tenantId: row.member.tenantId, memberId: row.memberId },
      intervalHours: row.intervalHours,
    };
  }

  // Each organization once, in the order its first due schedule was read.
  toTenants(rows: readonly DueTenantRow[]): TenantRef[] {
    return [...new Set(rows.map((row) => row.project.tenantId))].map((tenantId) => ({
      tenantId,
    }));
  }
}

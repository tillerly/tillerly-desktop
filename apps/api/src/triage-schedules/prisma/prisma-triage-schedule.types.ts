import type { Prisma } from '../../generated/prisma/client';
import type { dueSelect, dueTenantSelect, triageScheduleSelect } from '../triage-schedule.mapper';

export type TriageScheduleRow = Prisma.TriageScheduleGetPayload<{
  select: typeof triageScheduleSelect;
}>;

export type DueRow = Prisma.TriageScheduleGetPayload<{ select: typeof dueSelect }>;

export type DueTenantRow = Prisma.TriageScheduleGetPayload<{ select: typeof dueTenantSelect }>;

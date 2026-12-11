import { Module } from '@nestjs/common';
import { PrismaTriageScheduleRepository } from './prisma/prisma-triage-schedule.repository';
import { TriageScheduleQueriesService } from './triage-schedule-queries.service';
import { TriageScheduleMapper } from './triage-schedule.mapper';
import { TriageScheduleRepository } from './triage-schedule.repository';
import { ScheduleUtils } from './utils/schedule.utils';

// The members' triage schedules of their projects (D39): a table of its own, read by the scheduler,
// a deactivation and the run planner. Workspace shows a member's schedule on their project and sets
// it with the project's change: it reads the mapper and the rules of a schedule from here.
@Module({
  providers: [
    TriageScheduleQueriesService,
    TriageScheduleMapper,
    ScheduleUtils,
    { provide: TriageScheduleRepository, useClass: PrismaTriageScheduleRepository },
  ],
  exports: [TriageScheduleQueriesService, TriageScheduleMapper, ScheduleUtils],
})
export class TriageSchedulesModule {}

import { Module } from '@nestjs/common';
import { MembersModule } from '../members/members.module';
import { PlansModule } from '../plans/plans.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { BuilderController } from './builder.controller';
import { BuilderEventsListener } from './builder-events.listener';
import { BuilderService } from './builder.service';
import { BuilderTicketMapper } from './builder-ticket.mapper';
import { BuilderTicketRepository } from './builder-ticket.repository';
import { ProjectTicketsController } from './project-tickets/project-tickets.controller';
import { PlannedTicketsService } from './planned-tickets.service';
import { ProjectTicketsService } from './project-tickets/project-tickets.service';
import { PlannedEntryUtils } from './utils/planned-entry.utils';
import { PrismaBuilderTicketRepository } from './prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from './utils/builder-flow.utils';
import { BuilderTimelineUtils } from './utils/builder-timeline.utils';
import { StepSessionUtils } from './utils/step-session.utils';
import { TicketSourcesUtils } from './project-tickets/utils/ticket-sources.utils';
import { StartBranchRulesUtils } from './project-tickets/utils/start-branch-rules.utils';

// The Builder: a ticket of the member's projects through the fixed flow, from plan to merge, and
// the list of those tickets it is started from. It reads the projects and their trackers, depends on
// Planning, reads the resolvers' tickets of Delivery, listens to the outbox, and no module depends
// on it.
@Module({
  imports: [MembersModule, ProjectsModule, PlansModule, RunsModule, WorkModule],
  controllers: [BuilderController, ProjectTicketsController],
  providers: [
    BuilderService,
    ProjectTicketsService,
    BuilderEventsListener,
    PlannedTicketsService,
    PlannedEntryUtils,
    BuilderTicketMapper,
    BuilderFlowUtils,
    BuilderTimelineUtils,
    StepSessionUtils,
    TicketSourcesUtils,
    StartBranchRulesUtils,
    { provide: BuilderTicketRepository, useClass: PrismaBuilderTicketRepository },
  ],
  exports: [BuilderService],
})
export class BuilderModule {}

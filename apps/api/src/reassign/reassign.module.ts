import { Module } from '@nestjs/common';
import { BuilderModule } from '../builder/builder.module';
import { MembersModule } from '../members/members.module';
import { PlansModule } from '../plans/plans.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { ReassignController } from './reassign.controller';
import { ReassignMapper } from './reassign.mapper';
import { ReassignService } from './reassign.service';
import { AssigneeRulesUtils } from './utils/assignee-rules.utils';
import { OpenWorkUtils } from './utils/open-work.utils';
import { ProjectMovesUtils } from './utils/project-moves.utils';
import { ReassignSlotsUtils } from './utils/reassign-slots.utils';

// Reassign composes the modules whose rows move with a plan (D59): it lives beside them, since the
// Builder depends on Planning and neither can host it.
@Module({
  imports: [
    BuilderModule,
    MembersModule,
    PlansModule,
    ProjectsModule,
    RunnersModule,
    RunsModule,
    WorkModule,
  ],
  controllers: [ReassignController],
  providers: [
    ReassignService,
    ReassignMapper,
    AssigneeRulesUtils,
    OpenWorkUtils,
    ProjectMovesUtils,
    ReassignSlotsUtils,
  ],
})
export class ReassignModule {}

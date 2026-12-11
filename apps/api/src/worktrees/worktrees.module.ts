import { Module } from '@nestjs/common';
import { BuilderModule } from '../builder/builder.module';
import { MembersModule } from '../members/members.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { WorkModule } from '../work/work.module';
import { RunnerWorktreesController } from './runner-worktrees.controller';
import { WorktreeMapper } from './worktree.mapper';
import { WorktreesController } from './worktrees.controller';
import { WorktreesService } from './worktrees.service';
import { WorktreesStateUtils } from './utils/worktrees-state.utils';
import { WorktreeUseUtils } from './utils/worktree-use.utils';

// The worktrees of the members' Runners (D84): what each Runner lists of its worktrees,
// kept in memory, and their deletion by their owner. It reads the projects, the tickets, the Builder
// tickets and the sessions; nothing reads it. The Runner process's side is runner/RunnerWorktreesService.
@Module({
  imports: [MembersModule, RunnersModule, ProjectsModule, WorkModule, RunsModule, BuilderModule],
  controllers: [WorktreesController, RunnerWorktreesController],
  providers: [WorktreesService, WorktreeMapper, WorktreeUseUtils, WorktreesStateUtils],
})
export class WorktreesModule {}

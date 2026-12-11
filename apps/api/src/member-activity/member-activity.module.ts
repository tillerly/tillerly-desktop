import { Module } from '@nestjs/common';
import { BuilderModule } from '../builder/builder.module';
import { MembersModule } from '../members/members.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunnersModule } from '../runners/runners.module';
import { RunsModule } from '../runs/runs.module';
import { MemberActivityController } from './member-activity.controller';
import { MemberActivityMapper } from './member-activity.mapper';
import { MemberActivityService } from './member-activity.service';

// The members' activity reads the modules that own each fact: it lives beside them, as
// Deactivation does, since Members is imported by most of them.
@Module({
  imports: [BuilderModule, MembersModule, ProjectsModule, RunnersModule, RunsModule],
  controllers: [MemberActivityController],
  providers: [MemberActivityService, MemberActivityMapper],
})
export class MemberActivityModule {}

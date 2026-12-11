import { Module } from '@nestjs/common';
import { RunnersModule } from '../runners/runners.module';
import { TriageSchedulesModule } from '../triage-schedules/triage-schedules.module';
import { ProjectQueriesService } from './project-queries.service';
import { ProjectScansService } from './project-scans.service';
import { PrismaProjectRepository } from './prisma/prisma-project.repository';
import { ProjectMapper } from './project.mapper';
import { ProjectRepository } from './project.repository';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { CheckoutPlaceholdersUtils } from './utils/checkout-placeholders.utils';
import { ProjectRulesUtils } from './utils/project-rules.utils';
import { RepositoryMatchUtils } from './utils/repository-match.utils';
import { RepositoryNameUtils } from './utils/repository-name.utils';
import { ScanPlanUtils } from './utils/scan-plan.utils';

@Module({
  // The code host names the repository of a scanned remote; the connectors are chosen by role; the
  // member's Runner lists their folder. A project shows the member's triage schedule and
  // its change sets it (the triage schedules' mapper and rules).
  imports: [RunnersModule, TriageSchedulesModule],
  controllers: [ProjectsController],
  providers: [
    ProjectsService,
    ProjectQueriesService,
    ProjectScansService,
    ProjectMapper,
    CheckoutPlaceholdersUtils,
    ProjectRulesUtils,
    RepositoryMatchUtils,
    RepositoryNameUtils,
    ScanPlanUtils,
    { provide: ProjectRepository, useClass: PrismaProjectRepository },
  ],
  // Where a run works (Checkout, FolderCheckout) is the Runner process's: see runner/runner.module.ts.
  // The repository rule of a ticket (RepositoryMatchUtils) is Workspace's: the Builder asks it.
  exports: [
    ProjectsService,
    ProjectQueriesService,
    ProjectScansService,
    ProjectMapper,
    CheckoutPlaceholdersUtils,
    RepositoryMatchUtils,
    RepositoryNameUtils,
  ],
})
export class ProjectsModule {}

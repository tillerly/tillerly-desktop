import { Module } from '@nestjs/common';
import { ActorsModule } from '../actors/actors.module';
import { CustomPromptsModule } from '../custom-prompts/custom-prompts.module';
import { HarnessesModule } from '../harnesses/harnesses.module';
import { MembersModule } from '../members/members.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunnersModule } from '../runners/runners.module';
import { TriageSchedulesModule } from '../triage-schedules/triage-schedules.module';
import { WorkModule } from '../work/work.module';
import { PromptRendererUtils } from './utils/prompt-renderer.utils';
import { RunLogLinesUtils } from './utils/run-log-lines.utils';
import { RunOutcomeUtils } from './utils/run-outcome.utils';
import { PlannableRunMapper } from './plannable-run.mapper';
import { RunLifecycleMapper } from './run-lifecycle.mapper';
import { RunLifecycleRepository } from './run-lifecycle.repository';
import { RunLogRepository } from './run-log.repository';
import { RunPlanWorkMapper } from './run-plan-work.mapper';
import { RunLogMapper } from './run-log.mapper';
import { RunPlanWorkRepository } from './run-plan-work.repository';
import { Runner } from './runner.port';
import { SlotNameUtils } from './utils/slot-name.utils';
import { NewTicketFieldsUtils } from './utils/new-ticket-fields.utils';
// planning/: whether a queued run can start, and the job it becomes.
import { PlannerSessionTargetService } from './planning/planner-session-target.service';
import { ProjectSessionTargetService } from './planning/project-session-target.service';
import { ProjectPromptService } from './planning/project-prompt.service';
import { ProjectWorkspaceService } from './planning/project-workspace.service';
import { ResolverTargetStrategy } from './planning/strategies/resolver-target.strategy';
import { TriageTargetStrategy } from './planning/strategies/triage-target.strategy';
import { PromptTemplatesService } from './planning/prompt-templates.service';
import { PublisherSessionTargetService } from './planning/publisher-session-target.service';
import { RunPlannerService } from './planning/run-planner.service';
import { SessionReadinessService } from './planning/session-readiness.service';
import { SessionTargetPartsService } from './planning/session-target-parts.service';
import { BlockedUtils } from './planning/utils/blocked.utils';
import { DocumentationPagesUtils } from './planning/utils/documentation-pages.utils';
import { OnceUtils } from './planning/utils/once.utils';
import { PlannerPromptUtils } from './planning/utils/planner-prompt.utils';
import { ProjectTargetRulesUtils } from './planning/utils/project-target-rules.utils';
import { ResolverTicketUtils } from './planning/utils/resolver-ticket.utils';
import { RunOwnerRulesUtils } from './planning/utils/run-owner-rules.utils';
import { RunPromptUtils } from './views/utils/run-prompt.utils';
import { SessionPolicyUtils } from './planning/utils/session-policy.utils';
import { SessionReadinessRulesUtils } from './planning/utils/session-readiness-rules.utils';
import { SessionTicketsUtils } from './planning/utils/session-tickets.utils';
import { SessionToolsUtils } from './planning/utils/session-tools.utils';
import { TicketSelectionUtils } from './planning/utils/ticket-selection.utils';
import { TriageWindowUtils } from './planning/utils/triage-window.utils';
// queue/: what queues and cancels a session, the dispatcher, the start reconciliation, the scheduler.
import { RunDispatchLoopService } from './queue/run-dispatch-loop.service';
import { RunQueueRepository } from './queue/run-queue.repository';
import { RunQueueService } from './queue/run-queue.service';
import { RunReconciliationService } from './queue/run-reconciliation.service';
import { SchedulerService } from './queue/scheduler.service';
// pause/: Pause, Resume and Stop now.
import { PauseController } from './pause/pause.controller';
import { PauseService } from './pause/pause.service';
import { RunLogRetentionService } from './retention/run-log-retention.service';
import { LogRetentionUtils } from './retention/utils/log-retention.utils';
import { TenantSettingsModule } from '../tenant-settings/tenant-settings.module';
import { TenantsModule } from '../tenants/tenants.module';
import { LeastBusySlotsUtils } from './queue/utils/least-busy-slots.utils';
import { TriageRequestRulesUtils } from './queue/utils/triage-request-rules.utils';
// dispatch/: a started run, its token, its log, its outcome and RunFinished.
import { RunDispatchService } from './dispatch/run-dispatch.service';
import { RunEventsService } from './dispatch/run-events.service';
import { RunLogsService } from './dispatch/run-logs.service';
import { RunTokensService } from './dispatch/run-tokens.service';
// views/: the HTTP edge, and what the dashboard and the other modules read.
import { ProjectTriageController } from './views/project-triage.controller';
import { RunQueriesService } from './views/run-queries.service';
import { RunViewMapper } from './views/run-view.mapper';
import { RunViewsRepository } from './views/run-views.repository';
import { PoliciesModule } from '../policies/policies.module';
import { RunsController } from './views/runs.controller';
import { RunsService } from './views/runs.service';
import { TriagesController } from './views/triages.controller';
// remote-runner/: the Runner port's binding, over the members' Runners' streams.
import { RemoteRunner } from './remote-runner/remote-runner.adapter';
import { RunFollowersService } from './remote-runner/run-followers.service';
import { RunnerChannelService } from './remote-runner/runner-channel.service';
import { RunnerConfigurationService } from './remote-runner/runner-configuration.service';
import { RunnerController } from './remote-runner/runner.controller';
import { HelloRunsUtils } from './remote-runner/utils/hello-runs.utils';
import { RunnerCapabilitiesUtils } from './remote-runner/utils/runner-capabilities.utils';
// prisma/: the only files that know Prisma for the runs and their logs.
import { PrismaRunLifecycleRepository } from './prisma/prisma-run-lifecycle.repository';
import { PrismaRunLogRepository } from './prisma/prisma-run-log.repository';
import { PrismaRunPlanWorkRepository } from './prisma/prisma-run-plan-work.repository';
import { PrismaRunQueueRepository } from './prisma/prisma-run-queue.repository';
import { PrismaRunViewsRepository } from './prisma/prisma-run-views.repository';

const UTILS = [
  BlockedUtils,
  DocumentationPagesUtils,
  HelloRunsUtils,
  LeastBusySlotsUtils,
  NewTicketFieldsUtils,
  OnceUtils,
  PlannerPromptUtils,
  ProjectTargetRulesUtils,
  PromptRendererUtils,
  ResolverTicketUtils,
  RunLogLinesUtils,
  RunnerCapabilitiesUtils,
  RunOutcomeUtils,
  RunOwnerRulesUtils,
  RunPromptUtils,
  SessionPolicyUtils,
  SessionReadinessRulesUtils,
  SessionTicketsUtils,
  SessionToolsUtils,
  SlotNameUtils,
  TicketSelectionUtils,
  TriageRequestRulesUtils,
  TriageWindowUtils,
  LogRetentionUtils,
];

// The Agent Runtime (D103): the runs, wired family by family — planning, queue, pause,
// dispatch, retention, views, remote-runner —, the five run repositories bound to their Prisma
// implementations and the `Runner` port to `RemoteRunner`, each member's Runner process.
//
// It exports the queue, `RunsService`, `RunQueriesService` (what the other modules read of the
// runs), the tokens, the events, `RunnerChannelService` (D154), `SlotNameUtils` and
// `NewTicketFieldsUtils`. The refusals are a module of their own, `RunRefusalsModule`, which
// imports nothing: policies read it, and this module imports `PoliciesModule`.
//
// It imports Actors (`ResolverSlotsUtils`), CustomPrompts, Harnesses, Members, TenantSettings,
// Tenants, Policies, Projects (its `ProjectMapper` too), Runners, TriageSchedules and Work.
@Module({
  imports: [
    ActorsModule,
    CustomPromptsModule,
    HarnessesModule,
    MembersModule,
    TenantSettingsModule,
    TenantsModule,
    PoliciesModule,
    ProjectsModule,
    RunnersModule,
    TriageSchedulesModule,
    WorkModule,
  ],
  controllers: [
    RunsController,
    RunnerController,
    ProjectTriageController,
    TriagesController,
    PauseController,
  ],
  providers: [
    // planning/
    PromptTemplatesService,
    SessionTargetPartsService,
    ProjectSessionTargetService,
    ProjectPromptService,
    ProjectWorkspaceService,
    TriageTargetStrategy,
    ResolverTargetStrategy,
    PlannerSessionTargetService,
    PublisherSessionTargetService,
    SessionReadinessService,
    RunPlannerService,
    // queue/
    RunDispatchLoopService,
    RunReconciliationService,
    RunQueueService,
    SchedulerService,
    // pause/
    PauseService,
    // dispatch/
    RunEventsService,
    RunTokensService,
    RunLogsService,
    RunDispatchService,
    // retention/
    RunLogRetentionService,
    // views/
    RunsService,
    RunQueriesService,
    // remote-runner/
    RunFollowersService,
    RunnerChannelService,
    RunnerConfigurationService,
    // the mappers, the repositories and their Prisma implementations
    PlannableRunMapper,
    RunLifecycleMapper,
    RunPlanWorkMapper,
    RunLogMapper,
    RunViewMapper,
    ...UTILS,
    { provide: RunLifecycleRepository, useClass: PrismaRunLifecycleRepository },
    { provide: RunQueueRepository, useClass: PrismaRunQueueRepository },
    { provide: RunPlanWorkRepository, useClass: PrismaRunPlanWorkRepository },
    { provide: RunViewsRepository, useClass: PrismaRunViewsRepository },
    { provide: RunLogRepository, useClass: PrismaRunLogRepository },
    // Where the harness runs: each member's Runner process, connected to RunnerController.
    RemoteRunner,
    { provide: Runner, useExisting: RemoteRunner },
  ],
  exports: [
    RunQueueService,
    RunsService,
    RunQueriesService,
    RunTokensService,
    RunEventsService,
    // What the Permission requests ask of the Runners' channel (D154).
    RunnerChannelService,
    SlotNameUtils,
    NewTicketFieldsUtils,
  ],
})
export class RunsModule {}

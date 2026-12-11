import { Module } from '@nestjs/common';
import { MachineSettingsModule } from '../machine-settings/machine-settings.module';
import { PromptRendererUtils } from './utils/prompt-renderer.utils';
import { RunOutcomeUtils } from './utils/run-outcome.utils';
import { ConfirmationsModule } from '../confirmations/confirmations.module';
import { EgressModule } from '../egress/egress.module';
import { PermissionsModule } from '../permissions/permissions.module';
import { HarnessesModule } from '../harnesses/harnesses.module';
import { ProjectsModule } from '../projects/projects.module';
import { TicketToolsModule } from '../ticket-tools/ticket-tools.module';
import { HarnessProcessService } from './harness-process.service';
import { CommandSecretsService } from './command-secrets.service';
import { LocalRunner } from './local-runner.service';
import { MemberPolicyUtils } from './utils/member-policy.utils';
import { RedactionUtils } from './utils/redaction.utils';
import { CacheHintsUtils } from './utils/cache-hints.utils';
import { CaselessGlobUtils } from './utils/caseless-glob.utils';
import { RunFilesService } from './run-files.service';
import { JobSpecUtils } from './utils/job-spec.utils';
import { NodePathUtils } from './utils/node-path.utils';
import { RunEnvironmentUtils } from './utils/run-environment.utils';
import { NamedFilesUtils } from './utils/named-files.utils';
import { RunSandboxUtils } from './utils/run-sandbox.utils';
import { SessionBusUtils } from './utils/session-bus.utils';
import { WorktreeDenialsUtils } from './utils/worktree-denials.utils';
import { BoundedWalkUtils } from './utils/bounded-walk.utils';
import { WorkingFolderLinksUtils } from './utils/working-folder-links.utils';

// What runs a job on this machine: the harness in its working area (the checkout of the projects),
// its process group, its environment and its sandbox with its egress, its files, and its session held
// for the tools.
@Module({
  imports: [
    ConfirmationsModule,
    EgressModule,
    HarnessesModule,
    MachineSettingsModule,
    PermissionsModule,
    ProjectsModule,
    TicketToolsModule,
  ],
  providers: [
    LocalRunner,
    CommandSecretsService,
    HarnessProcessService,
    MemberPolicyUtils,
    RedactionUtils,
    CacheHintsUtils,
    CaselessGlobUtils,
    RunFilesService,
    JobSpecUtils,
    NamedFilesUtils,
    NodePathUtils,
    PromptRendererUtils,
    RunEnvironmentUtils,
    RunOutcomeUtils,
    RunSandboxUtils,
    SessionBusUtils,
    WorktreeDenialsUtils,
    BoundedWalkUtils,
    WorkingFolderLinksUtils,
  ],
  exports: [LocalRunner],
})
export class SessionsModule {}

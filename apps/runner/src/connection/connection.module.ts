import { Module } from '@nestjs/common';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { HarnessesModule } from '../harnesses/harnesses.module';
import { PermissionsModule } from '../permissions/permissions.module';
import { ProjectsModule } from '../projects/projects.module';
import { SessionsModule } from '../sessions/sessions.module';
import { WorktreesModule } from '../worktrees/worktrees.module';
import { HeldRunsService } from './held-runs.service';
import { JobTenantUtils } from './utils/job-tenant.utils';
import { RunFilesSweepService } from './run-files-sweep.service';
import { RunnerConnectionService } from './runner-connection.service';
import { RunnerEventsService } from './runner-events.service';
import { RunnerReportsService } from './runner-reports.service';
import { JobReadingUtils } from './utils/job-reading.utils';
import { ReconnectUtils } from './utils/reconnect.utils';

// The Runner's session with its control plane: the stream, the hello, every event handed to the
// domain it is for, the runs it holds, the reconnection and the revocation — and the two loops that
// run only while the API holds its stream (the sweep of the runs' files, the reports of the
// harnesses). It sits above the domains: they talk to the API through the ControlPlane port, and it
// calls them.
@Module({
  imports: [
    ControlPlaneModule,
    SessionsModule,
    HarnessesModule,
    PermissionsModule,
    ProjectsModule,
    WorktreesModule,
  ],
  providers: [
    RunnerConnectionService,
    RunnerEventsService,
    HeldRunsService,
    JobTenantUtils,
    ReconnectUtils,
    JobReadingUtils,
    RunFilesSweepService,
    RunnerReportsService,
  ],
  // What the Runner app reads of the connection (ControlModule, D157).
  exports: [RunnerConnectionService],
})
export class ConnectionModule {}

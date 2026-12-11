import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { HarnessUsageService } from '../../src/harnesses/harness-usage.service';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import type { ProjectScansService } from '../../src/projects/project-scans.service';
import type { ProjectsService } from '../../src/projects/projects.service';
import type { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import type { RunnersService } from '../../src/runners/runners.service';
import { RemoteRunner } from '../../src/runs/remote-runner/remote-runner.adapter';
import { RunFollowersService } from '../../src/runs/remote-runner/run-followers.service';
import { RunnerConfigurationService } from '../../src/runs/remote-runner/runner-configuration.service';
import { RunnerController } from '../../src/runs/remote-runner/runner.controller';
import { RunnerStreamsService } from '../../src/runs/remote-runner/runner-streams.service';
import { HelloRunsUtils } from '../../src/runs/remote-runner/utils/hello-runs.utils';
import { RunnerCapabilitiesUtils } from '../../src/runs/remote-runner/utils/runner-capabilities.utils';
import { RunnerAskEventsUtils } from '../../src/runs/remote-runner/utils/runner-ask-events.utils';
import type { RunnerOwnersService } from '../../src/runners/runner-owners.service';
import { runnerOwnersOver } from '../runners/runner-owners-fixtures';
import type { SettingsService } from '../../src/settings/settings.service';

// What the API's side of the Runners' link is built over: the harnesses and the Runners' rows (their
// revocations, their wait reasons), the presence, and what only the controller's routes reach — an
// empty stand-in for each a test does not give.
export interface RemoteRunnerParts {
  harnesses: HarnessesService;
  runners: RunnersService;
  presence: RunnerPresenceService;
  settings?: SettingsService;
  projects?: ProjectsService;
  scans?: ProjectScansService;
  usage?: HarnessUsageService;
  errors?: ErrorUtils;
  capabilities?: RunnerCapabilitiesUtils;
  // Whose a member's work's Runner is: each member a person of their own, unless a test names them.
  owners?: RunnerOwnersService;
}

// RemoteRunner, its streams and the runs it follows, as RunsModule wires them, initialized as Nest
// does; and RunnerController over them, the routes a Runner calls.
export const remoteRunnerOver = ({
  harnesses,
  runners,
  presence,
  settings = {} as SettingsService,
  projects = {} as ProjectsService,
  scans = {} as ProjectScansService,
  usage = {} as HarnessUsageService,
  errors = new ErrorUtils(),
  capabilities = new RunnerCapabilitiesUtils(),
  owners = runnerOwnersOver(),
}: RemoteRunnerParts) => {
  const streams = new RunnerStreamsService(presence, new RunnerAskEventsUtils());
  const followers = new RunFollowersService();
  const remote = new RemoteRunner(
    streams,
    followers,
    harnesses,
    new HelloRunsUtils(),
    runners,
    owners,
    errors,
    capabilities,
  );
  streams.onModuleInit();
  remote.onModuleInit();
  const configuration = new RunnerConfigurationService(settings, projects, harnesses, owners);
  const controller = new RunnerController(
    remote,
    followers,
    configuration,
    scans,
    harnesses,
    usage,
  );
  return { remote, streams, followers, configuration, controller };
};

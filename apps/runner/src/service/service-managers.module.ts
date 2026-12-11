import { type DynamicModule, Module, type Provider } from '@nestjs/common';
import { RunnerCommonModule } from '../common/runner-common.module';
import { RunnerConfigModule } from '../config/config.module';
import { RUNNER_HOST } from '../config/config.constants';
import { loadRunnerHost } from '../config/runner-config';
import { LaunchdServiceManager } from './launchd/launchd-service-manager.adapter';
import type { ServiceManager } from './service-manager.port';
import { ServiceManagers } from './service-managers';
import { SERVICE_IDENTITY, SERVICE_MANAGER_LIST } from './service.constants';
import { SystemdServiceManager } from './systemd/systemd-service-manager.adapter';
import { LaunchdPlistUtils } from './utils/launchd-plist.utils';
import { ServiceControlUtils } from './utils/service-control.utils';
import { ServiceFileUtils } from './utils/service-file.utils';
import { ServiceProgramUtils } from './utils/service-program.utils';
import { SystemdUnitUtils } from './utils/systemd-unit.utils';

// The managers of one service of the user (D184): launchd's and systemd's, for the service its
// importer names — the provider of SERVICE_IDENTITY it is given: the Runner's by its edition
// (ServiceModule), the application's API's (ApiCommandsModule) —, with the machine and the
// process (RUNNER_HOST) and what writes and reads the service's files.
@Module({})
export class ServiceManagersModule {
  static of(identity: Provider): DynamicModule {
    return {
      module: ServiceManagersModule,
      imports: [RunnerCommonModule, RunnerConfigModule],
      providers: [
        // The machine and the process, read by config/ for these commands only: the Runner holds none.
        { provide: RUNNER_HOST, useFactory: loadRunnerHost },
        identity,
        LaunchdServiceManager,
        SystemdServiceManager,
        {
          provide: SERVICE_MANAGER_LIST,
          useFactory: (
            launchd: LaunchdServiceManager,
            systemd: SystemdServiceManager,
          ): ServiceManager[] => [launchd, systemd],
          inject: [LaunchdServiceManager, SystemdServiceManager],
        },
        ServiceManagers,
        LaunchdPlistUtils,
        SystemdUnitUtils,
        ServiceFileUtils,
        ServiceProgramUtils,
        ServiceControlUtils,
      ],
      exports: [
        ServiceManagers,
        ServiceFileUtils,
        ServiceProgramUtils,
        ServiceControlUtils,
        RUNNER_HOST,
        SERVICE_IDENTITY,
      ],
    };
  }
}

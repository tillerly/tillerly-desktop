import { Module } from '@nestjs/common';
import { RunnerCommonModule } from '../common/runner-common.module';
import { RunnerConfigModule } from '../config/config.module';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { ServiceCommandsService } from './service-commands.service';
import { ServiceManagersModule } from './service-managers.module';
import { RUNNER_SERVICES, SERVICE_IDENTITY } from './service.constants';
import type { ServiceIdentity } from './service.interface';
import { ServiceEnvironmentUtils } from './utils/service-environment.utils';
import { ServiceInstallUtils } from './utils/service-install.utils';
import { ServiceReportUtils } from './utils/service-report.utils';

// The commands of the Runner's service of the user, for the application's main process (D200): no
// pairing, no connection, no server — the service it installs runs the Runner. A manager per
// platform; Windows has none. The service is its edition's: development's tillerly.runner, or the
// application's own labels.
@Module({
  imports: [
    RunnerCommonModule,
    RunnerConfigModule,
    ServiceManagersModule.of({
      provide: SERVICE_IDENTITY,
      useFactory: (config: RunnerConfig): ServiceIdentity => RUNNER_SERVICES[config.edition],
      inject: [RUNNER_CONFIG],
    }),
  ],
  providers: [
    ServiceInstallUtils,
    ServiceEnvironmentUtils,
    ServiceReportUtils,
    ServiceCommandsService,
  ],
  exports: [ServiceCommandsService],
})
export class ServiceModule {}

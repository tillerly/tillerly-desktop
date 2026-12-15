import { Module } from '@nestjs/common';
import { RunnerCommonModule } from '../../common/runner-common.module';
import { RunnerConfigModule } from '../../config/config.module';
import { ServiceManagersModule } from '../service-managers.module';
import { API_SERVICE, SERVICE_IDENTITY } from '../service.constants';
import { ServiceInstallUtils } from '../utils/service-install.utils';
import { ApiCommandsService } from './api-commands.service';
import { ApiPathsModule } from './api-paths.module';
import { ApiFilesUtils } from './utils/api-files.utils';
import { ApiReportUtils } from './utils/api-report.utils';

// The commands of the application's API's service, for the application's main process (D200): the
// managers of the service named API_SERVICE, and what reads the API's files for its report.
@Module({
  imports: [
    RunnerCommonModule,
    RunnerConfigModule,
    ApiPathsModule,
    ServiceManagersModule.of({ provide: SERVICE_IDENTITY, useValue: API_SERVICE }),
  ],
  providers: [ApiFilesUtils, ApiReportUtils, ServiceInstallUtils, ApiCommandsService],
  exports: [ApiCommandsService],
})
export class ApiCommandsModule {}

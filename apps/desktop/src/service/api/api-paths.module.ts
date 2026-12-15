import { Module } from '@nestjs/common';
import { join } from 'node:path';
import { RunnerConfigModule } from '../../config/config.module';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { API_SERVICE_PATHS } from './api-service.constants';
import type { ApiServicePaths } from './api-service.interface';
import { ApiPathsUtils } from './utils/api-paths.utils';

// Where the API's service finds its programs and keeps its files, for its commands and its
// supervisor: the binary running this process (Electron's, as Node), the application's folder (the
// Runner's data directory in the application's edition), and the Resources above the folder of the
// application's bundles — this code is bundled into its desktop/ (D200).
@Module({
  imports: [RunnerConfigModule],
  providers: [
    ApiPathsUtils,
    {
      provide: API_SERVICE_PATHS,
      useFactory: (config: RunnerConfig, paths: ApiPathsUtils): ApiServicePaths =>
        paths.pathsOf(process.execPath, config.dataDir, join(__dirname, '..')),
      inject: [RUNNER_CONFIG, ApiPathsUtils],
    },
  ],
  exports: [API_SERVICE_PATHS],
})
export class ApiPathsModule {}

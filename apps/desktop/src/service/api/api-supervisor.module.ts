import { Module } from '@nestjs/common';
import { RunnerCommonModule } from '../../common/runner-common.module';
import { RunnerConfigModule } from '../../config/config.module';
import { RUNNER_CONFIG, RUNNER_HOST } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { API_SERVICE_VERSION } from './api-service.constants';
import { loadRunnerHost } from '../../config/runner-config';
import { ApiKeychain } from './api-keychain.port';
import { ApiProcess } from './api-process.port';
import { KeyringApiKeychain } from './keyring-api-keychain.adapter';
import { ApiPathsModule } from './api-paths.module';
import { ApiSupervisorService } from './api-supervisor.service';
import { ProcessApi } from './process-api.adapter';
import { ProcessPostgresServer } from './process-postgres-server.adapter';
import { PostgresServer } from './postgres-server.port';
import { ApiEnvironmentUtils } from './utils/api-environment.utils';
import { ApiFilesUtils } from './utils/api-files.utils';
import { ApiPortUtils } from './utils/api-port.utils';
import { ApiStartRulesUtils } from './utils/api-start-rules.utils';
import { BackupsUtils } from './utils/backups.utils';
import { ClusterUtils } from './utils/cluster.utils';
import { MigrationsUtils } from './utils/migrations.utils';
import { ServiceChildUtils } from './utils/service-child.utils';
import { SocketFolderUtils } from './utils/socket-folder.utils';

// The application's API's service at work (D184): desktop/api-service.js (D200), in an
// application of its own (service/api/main.ts) — no pairing, no connection, no server of its own —, the
// parent of PostgreSQL and the API (ApiSupervisorService).
@Module({
  imports: [RunnerCommonModule, RunnerConfigModule, ApiPathsModule],
  providers: [
    { provide: RUNNER_HOST, useFactory: loadRunnerHost },
    {
      provide: API_SERVICE_VERSION,
      useFactory: (config: RunnerConfig): string => config.version,
      inject: [RUNNER_CONFIG],
    },
    ApiStartRulesUtils,
    ApiFilesUtils,
    ApiPortUtils,
    ApiEnvironmentUtils,
    SocketFolderUtils,
    ClusterUtils,
    BackupsUtils,
    MigrationsUtils,
    ServiceChildUtils,
    { provide: PostgresServer, useClass: ProcessPostgresServer },
    { provide: ApiProcess, useClass: ProcessApi },
    { provide: ApiKeychain, useClass: KeyringApiKeychain },
    ApiSupervisorService,
  ],
})
export class ApiSupervisorModule {}

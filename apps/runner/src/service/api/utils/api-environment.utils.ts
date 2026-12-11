import { Injectable } from '@nestjs/common';
import { EnvironmentUtils } from '../../../common/utils/environment.utils';
import type { RunnerHost } from '../../../config/config.interface';
import { RUN_AS_NODE_VALUE, RUN_AS_NODE_VARIABLE } from '../../service.constants';
import { API_ENVIRONMENT, MIGRATION_VARIABLES, SYSTEM_VARIABLES } from '../api-service.constants';
import type { ApiServicePaths } from '../api-service.interface';

// What each child of the API's service is given (D184): built, never inherited —
// the service's own environment is its unit's, and nothing secret is in it. The API: production, its
// secrets read from the keychain in its process, its port, its folder, its socket, run as Node by
// Electron's binary; migrate deploy: the socket and its schema engine, Prisma told to ask the network
// nothing. PostgreSQL and initdb are given nothing: LC_* is C, the collation ICU's.
@Injectable()
export class ApiEnvironmentUtils {
  constructor(private readonly environments: EnvironmentUtils) {}

  apiOf(
    host: RunnerHost,
    paths: ApiServicePaths,
    port: number,
    socketFolder: string,
  ): NodeJS.ProcessEnv {
    return Object.fromEntries(
      this.systemOf(host).concat([
        [RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE],
        [API_ENVIRONMENT.env, API_ENVIRONMENT.production],
        [API_ENVIRONMENT.secrets, API_ENVIRONMENT.keychain],
        [API_ENVIRONMENT.port, String(port)],
        [API_ENVIRONMENT.dataDir, paths.apiDir],
        [API_ENVIRONMENT.socket, socketFolder],
      ]),
    );
  }

  migrationOf(host: RunnerHost, paths: ApiServicePaths, socketFolder: string): NodeJS.ProcessEnv {
    return Object.fromEntries(
      this.systemOf(host).concat(
        [
          [RUN_AS_NODE_VARIABLE, RUN_AS_NODE_VALUE],
          [MIGRATION_VARIABLES.engine, paths.schemaEngine],
          [API_ENVIRONMENT.socket, socketFolder],
        ],
        MIGRATION_VARIABLES.quiet.map((pair): [string, string] => [pair[0], pair[1]]),
      ),
    );
  }

  postgres(): NodeJS.ProcessEnv {
    return {};
  }

  private systemOf(host: RunnerHost): [string, string][] {
    return Object.entries(this.environments.only(host.environment, SYSTEM_VARIABLES)).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    );
  }
}

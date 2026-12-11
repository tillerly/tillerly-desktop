import { Injectable } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { JsonFileService } from '../../../common/json-file.service';
import { CLUSTER_MARK } from '../api-service.constants';
import type { ApiServicePaths } from '../api-service.interface';
import type { AppliedMigrations, Endpoint, StartFailure, StartWaiting } from '../api-service.types';
import {
  appliedMigrationsSchema,
  endpointSchema,
  startFailureSchema,
  startWaitingSchema,
} from '../api-service.validators';

// The API's service's four files in the API's data folder, each read
// with its schema — missing or of another shape, none — and written whole, the user's only:
// endpoint.json, which the application reads the URL from; start-failure.json, its failed start's
// screen; start-waiting.json, what a start waits for; migrations.json, what the cluster was migrated to.
@Injectable()
export class ApiFilesUtils {
  constructor(private readonly files: JsonFileService) {}

  endpoint(paths: ApiServicePaths): Endpoint | null {
    return this.files.read(paths.endpointFile, endpointSchema);
  }

  writeEndpoint(paths: ApiServicePaths, endpoint: Endpoint): Promise<void> {
    return this.files.write(paths.endpointFile, endpoint);
  }

  failure(paths: ApiServicePaths): StartFailure | null {
    return this.files.read(paths.failureFile, startFailureSchema);
  }

  writeFailure(paths: ApiServicePaths, failure: StartFailure): Promise<void> {
    return this.files.write(paths.failureFile, failure);
  }

  clearFailure(paths: ApiServicePaths): Promise<void> {
    return this.files.remove(paths.failureFile);
  }

  waiting(paths: ApiServicePaths): StartWaiting | null {
    return this.files.read(paths.waitingFile, startWaitingSchema);
  }

  writeWaiting(paths: ApiServicePaths, waiting: StartWaiting): Promise<void> {
    return this.files.write(paths.waitingFile, waiting);
  }

  clearWaiting(paths: ApiServicePaths): Promise<void> {
    return this.files.remove(paths.waitingFile);
  }

  applied(paths: ApiServicePaths): AppliedMigrations | null {
    return this.files.read(paths.migrationsFile, appliedMigrationsSchema);
  }

  writeApplied(paths: ApiServicePaths, applied: AppliedMigrations): Promise<void> {
    return this.files.write(paths.migrationsFile, applied);
  }

  // Whether a cluster is there: initdb made it whole (it is renamed into place only once made).
  clusterExists(paths: ApiServicePaths): boolean {
    return existsSync(join(paths.cluster, CLUSTER_MARK));
  }
}

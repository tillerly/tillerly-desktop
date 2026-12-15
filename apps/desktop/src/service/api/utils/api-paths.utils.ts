import { Injectable } from '@nestjs/common';
import { join } from 'node:path';
import {
  API_FOLDER,
  API_MAIN,
  BACKUPS_FOLDER,
  CLUSTER_DRAFT_FOLDER,
  CLUSTER_FOLDER,
  ENDPOINT_FILE,
  FAILURE_FILE,
  WAITING_FILE,
  MIGRATIONS_FILE,
  POSTGRES_BIN,
  PRISMA_CLI,
  PRISMA_DIR,
  RESOURCES_FROM_BUNDLE,
  SCHEMA_ENGINE,
} from '../api-service.constants';
import type { ApiServicePaths } from '../api-service.interface';

// Where the API's service finds its programs and keeps its files: the application's folder
// (its data directory), and the installed application's Resources, two folders above the folder of
// its bundles in its archive.
@Injectable()
export class ApiPathsUtils {
  pathsOf(node: string, dataDir: string, bundleDir: string): ApiServicePaths {
    const resources = this.under(bundleDir, RESOURCES_FROM_BUNDLE);
    const apiDir = join(dataDir, API_FOLDER);
    return {
      node,
      dataDir,
      apiDir,
      cluster: join(apiDir, CLUSTER_FOLDER),
      clusterDraft: join(apiDir, CLUSTER_DRAFT_FOLDER),
      endpointFile: join(apiDir, ENDPOINT_FILE),
      failureFile: join(apiDir, FAILURE_FILE),
      waitingFile: join(apiDir, WAITING_FILE),
      migrationsFile: join(apiDir, MIGRATIONS_FILE),
      backupsDir: join(dataDir, BACKUPS_FOLDER),
      postgresBin: this.under(resources, POSTGRES_BIN),
      apiMain: this.under(resources, API_MAIN),
      prismaCli: this.under(resources, PRISMA_CLI),
      prismaDir: this.under(resources, PRISMA_DIR),
      schemaEngine: this.under(resources, SCHEMA_ENGINE),
    };
  }

  private under(folder: string, parts: readonly string[]): string {
    return parts.reduce((path, part) => join(path, part), folder);
  }
}

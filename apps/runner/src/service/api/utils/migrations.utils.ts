import { Injectable } from '@nestjs/common';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { DomainError } from '../../../common/domain-error';
import type { ExecResult } from '../../../common/common.interface';
import { ProcessUtils } from '../../../common/utils/process.utils';
import {
  MIGRATION_TIMEOUT_MS,
  MIGRATIONS_FOLDER,
  PRISMA_CONFIG,
  PRISMA_DATABASE_ERROR,
  PRISMA_MIGRATION_NAME,
  START_SAID,
} from '../api-service.constants';
import { ApiStartFailed } from '../api-service.errors';
import type { ApiServicePaths } from '../api-service.interface';
import { ApiStartRulesUtils } from './api-start-rules.utils';

// The API's migrations on the installed application: those the bundle holds — one folder each,
// named so that they sort as they were made —, and `prisma migrate deploy` run as development runs it,
// by the Prisma CLI of the bundle on Electron's binary as Node, its schema engine the one beside it.
@Injectable()
export class MigrationsUtils {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly rules: ApiStartRulesUtils,
  ) {}

  async bundled(paths: ApiServicePaths): Promise<string[]> {
    const entries = await readdir(join(paths.prismaDir, MIGRATIONS_FOLDER), {
      withFileTypes: true,
    });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  }

  deploy(paths: ApiServicePaths, env: NodeJS.ProcessEnv): Promise<ExecResult> {
    return this.processes.execFile({
      file: paths.node,
      args: [
        paths.prismaCli,
        'migrate',
        'deploy',
        '--config',
        join(paths.prismaDir, PRISMA_CONFIG),
      ],
      cwd: paths.prismaDir,
      env,
      timeoutMs: MIGRATION_TIMEOUT_MS,
    });
  }

  // A deploy that failed, in one line: the migration Prisma names and the database's error —
  // "Migration 20261205… failed: ERROR: …" —, else the first line of what it said.
  refusalOf(result: ExecResult): DomainError | null {
    return result.code === 0
      ? null
      : new ApiStartFailed('migration', this.firstLineOf(`${result.stderr}\n${result.stdout}`));
  }

  firstLineOf(output: string): string {
    const name = PRISMA_MIGRATION_NAME.exec(output)?.[1];
    const error = PRISMA_DATABASE_ERROR.exec(output)?.[1]?.trim();
    return name !== undefined && error !== undefined
      ? START_SAID.migrationOf(name, error)
      : this.rules.firstLineOf(output) || START_SAID.migrationFailed;
  }
}

import { Injectable } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { chmod, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { assertNoRefusal } from '../../../common/assert';
import type { DomainError } from '../../../common/domain-error';
import type { ExecResult } from '../../../common/common.interface';
import { ProcessUtils } from '../../../common/utils/process.utils';
import {
  CLUSTER_MODE,
  CLUSTER_STATEMENTS,
  DATABASE_NAME,
  DATABASE_ROLES,
  HBA_FILE,
  IDENT_FILE,
  IDENT_MAP,
  INITDB_ARGUMENTS,
  INITDB_TIMEOUT_MS,
  MAINTENANCE_DATABASE,
  SINGLE_USER_ERROR,
} from '../api-service.constants';
import { ApiStartFailed } from '../api-service.errors';
import type { ApiServicePaths } from '../api-service.interface';
import { ApiStartRulesUtils } from './api-start-rules.utils';

// PostgreSQL's cluster in the API's data folder (D184), made at the first start: initdb into a
// draft (ICU's root collation, peer on the socket, TCP refused), its pg_hba.conf and pg_ident.conf
// written — the system's user, and only them, mapped to the roles tillerly and tillerly_api —, the
// database tillerly and the API's role made by PostgreSQL in single-user mode — no client is
// bundled —, then the API's rights on what tillerly will make there given on that database (default
// privileges are a database's), then renamed into place: a cluster half made is never taken for
// one.
@Injectable()
export class ClusterUtils {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly rules: ApiStartRulesUtils,
  ) {}

  async initialize(paths: ApiServicePaths, user: string): Promise<void> {
    await rm(paths.clusterDraft, { recursive: true, force: true });
    const made = await this.processes.execFile({
      file: join(paths.postgresBin, 'initdb'),
      args: ['-D', paths.clusterDraft].concat(INITDB_ARGUMENTS),
      env: {},
      timeoutMs: INITDB_TIMEOUT_MS,
    });
    assertNoRefusal(this.refusalOf(made));
    await writeFile(join(paths.clusterDraft, HBA_FILE), this.hbaOf(), { mode: 0o600 });
    await writeFile(join(paths.clusterDraft, IDENT_FILE), this.identOf(user), { mode: 0o600 });
    assertNoRefusal(
      this.refusalOf(
        await this.singleUser(paths, MAINTENANCE_DATABASE, CLUSTER_STATEMENTS.cluster),
      ),
    );
    assertNoRefusal(
      this.refusalOf(await this.singleUser(paths, DATABASE_NAME, CLUSTER_STATEMENTS.database)),
    );
    await rm(paths.cluster, { recursive: true, force: true });
    await rename(paths.clusterDraft, paths.cluster);
    await chmod(paths.cluster, CLUSTER_MODE);
  }

  // The socket only, the two roles only, by peer through the map: nothing else is let in.
  hbaOf(): string {
    return [
      '# Written by the API’s service of Tillerly Desktop: the socket only, by peer.',
      `local all ${DATABASE_ROLES.join(',')} peer map=${IDENT_MAP}`,
      '',
    ].join('\n');
  }

  // The system's user, and only them, may be either role (a name quoted: it may hold an @ or a dot).
  identOf(user: string): string {
    return ['# Written by the API’s service of Tillerly Desktop: the system’s user is the roles.']
      .concat(
        DATABASE_ROLES.map((role) => `${IDENT_MAP} "${user}" ${role}`),
        [''],
      )
      .join('\n');
  }

  private refusalOf(result: ExecResult): DomainError | null {
    return result.code === 0
      ? null
      : new ApiStartFailed(
          'postgres',
          this.rules.firstLineOf(`${result.stderr}\n${result.stdout}`),
        );
  }

  // PostgreSQL in single-user mode on a database of the draft, given its statements on its input, one
  // a line.
  private singleUser(
    paths: ApiServicePaths,
    database: string,
    statements: readonly string[],
  ): Promise<ExecResult> {
    return new Promise((resolve) => {
      const child = spawn(
        join(paths.postgresBin, 'postgres'),
        ['--single', '-D', paths.clusterDraft, database],
        { env: {}, stdio: ['pipe', 'pipe', 'pipe'] },
      );
      const out: Buffer[] = [];
      const err: Buffer[] = [];
      child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
      child.stderr.on('data', (chunk: Buffer) => err.push(chunk));
      child.once('error', (error) => resolve({ code: 1, stdout: '', stderr: error.message }));
      // Single-user mode ends with 0 though a statement failed: its ERROR line says so.
      child.once('close', (code) => {
        const stderr = Buffer.concat(err).toString('utf8');
        resolve({
          code: SINGLE_USER_ERROR.test(stderr) ? 1 : (code ?? 1),
          stdout: Buffer.concat(out).toString('utf8'),
          stderr,
        });
      });
      child.stdin.end(`${statements.join('\n')}\n`);
    });
  }
}

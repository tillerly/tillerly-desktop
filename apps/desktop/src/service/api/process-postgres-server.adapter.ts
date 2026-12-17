import { Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { assertNoRefusal } from '../../common/assert';
import type { DomainError } from '../../common/domain-error';
import { PauseUtils } from '../../common/utils/pause.utils';
import {
  POSTGRES_PORT,
  POSTGRES_READY_MS,
  POSTGRES_SETTINGS,
  POSTMASTER_PID,
  POSTMASTER_READY,
  START_SAID,
  STOP_GRACE_MS,
  WAIT_POLL_MS,
} from './api-service.constants';
import { ApiStartFailed } from './api-service.errors';
import type { ApiServicePaths, ChildEnd, ServiceChild } from './api-service.interface';
import type { ChildWait } from './api-service.types';
import { PostgresServer } from './postgres-server.port';
import { ApiEnvironmentUtils } from './utils/api-environment.utils';
import { ApiStartRulesUtils } from './utils/api-start-rules.utils';
import { ServiceChildUtils } from './utils/service-child.utils';

// PostgreSQL run by the API's service (D184): `postgres` itself as its child — never pg_ctl's
// daemon, so that its end is the service's to see —, on the cluster, its socket in the short folder
// with no TCP (POSTGRES_SETTINGS); ready once postmaster.pid's last line says so; stopped by a fast
// shutdown (SIGINT), which ends its connections and writes a checkpoint.
@Injectable()
export class ProcessPostgresServer extends PostgresServer {
  private running: ServiceChild | null = null;
  // The stop under way, which everyone who asks one waits for: the API's ends before PostgreSQL's starts.
  private stopping: Promise<void> | null = null;

  private readonly refusals: Readonly<
    Record<ChildWait, (child: ServiceChild) => DomainError | null>
  > = {
    ready: () => null,
    ended: (child) =>
      new ApiStartFailed(
        'postgres',
        this.rules.firstLineOf(child.output()) || START_SAID.postgresEnded(null),
      ),
    timeout: () => new ApiStartFailed('postgres', START_SAID.postgresSlow),
  };

  constructor(
    private readonly children: ServiceChildUtils,
    private readonly environments: ApiEnvironmentUtils,
    private readonly rules: ApiStartRulesUtils,
    private readonly pause: PauseUtils,
  ) {
    super();
  }

  async start(paths: ApiServicePaths, socketFolder: string): Promise<void> {
    const child = this.children.start({
      file: join(paths.postgresBin, 'postgres'),
      args: ['-D', paths.cluster, '-k', socketFolder, '-p', String(POSTGRES_PORT)].concat(
        POSTGRES_SETTINGS.flatMap((setting) => ['-c', setting]),
      ),
      env: this.environments.postgres(),
    });
    this.running = child;
    const wait = await this.children.until(child, () => this.ready(paths), POSTGRES_READY_MS);
    assertNoRefusal(this.refusals[wait](child));
  }

  ended(): Promise<ChildEnd> {
    return this.running?.ended ?? new Promise<ChildEnd>(() => undefined);
  }

  stop(): Promise<void> {
    this.stopping ??= this.stopRunning().finally(() => {
      this.stopping = null;
    });
    return this.stopping;
  }

  private async stopRunning(): Promise<void> {
    const running = this.running;
    this.running = null;
    await (running === null ? Promise.resolve() : this.children.stop(running, 'SIGINT'));
  }

  async stopLeftover(paths: ApiServicePaths): Promise<void> {
    const pid = await this.leftoverOf(paths);
    await (pid === null ? Promise.resolve() : this.stopProcess(pid));
  }

  // postmaster.pid names its folder on its second line: a pid of another cluster is not ours to stop.
  private async leftoverOf(paths: ApiServicePaths): Promise<number | null> {
    const lines = await this.pidLines(paths);
    const pid = Number(lines[0]);
    return lines[1] === paths.cluster && Number.isInteger(pid) && this.alive(pid) ? pid : null;
  }

  private async stopProcess(pid: number): Promise<void> {
    process.kill(pid, 'SIGINT');
    const deadline = Date.now() + STOP_GRACE_MS;
    while (this.alive(pid) && Date.now() < deadline) {
      await this.pause.for(WAIT_POLL_MS);
    }
  }

  private async ready(paths: ApiServicePaths): Promise<boolean> {
    const lines = await this.pidLines(paths);
    return lines.at(-1) === POSTMASTER_READY;
  }

  private async pidLines(paths: ApiServicePaths): Promise<string[]> {
    const text = await readFile(join(paths.cluster, POSTMASTER_PID), 'utf8').catch(() => '');
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');
  }

  private alive(pid: number): boolean {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }
}

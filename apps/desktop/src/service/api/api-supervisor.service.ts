import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { RUNNER_HOST } from '../../config/config.constants';
import type { RunnerHost } from '../../config/config.interface';
import { PauseUtils } from '../../common/utils/pause.utils';
import { ApiKeychain } from './api-keychain.port';
import {
  API_SAID,
  API_SERVICE_PATHS,
  API_SERVICE_VERSION,
  API_START_ENDS,
  KEYCHAIN_WAIT_MS,
  START_SAID,
} from './api-service.constants';
import { ApiStartFailed } from './api-service.errors';
import type { ApiServicePaths, ApiStartRun } from './api-service.interface';
import type { ApiServiceEnd, ApiStartState } from './api-service.types';
import { ApiProcess } from './api-process.port';
import { PostgresServer } from './postgres-server.port';
import { ApiEnvironmentUtils } from './utils/api-environment.utils';
import { ApiFilesUtils } from './utils/api-files.utils';
import { ApiPortUtils } from './utils/api-port.utils';
import { ApiStartRulesUtils } from './utils/api-start-rules.utils';
import { BackupsUtils } from './utils/backups.utils';
import { ClusterUtils } from './utils/cluster.utils';
import { MigrationsUtils } from './utils/migrations.utils';
import { SocketFolderUtils } from './utils/socket-folder.utils';

// The application's API's service (D184): what its program, desktop/api-service.js (D200),
// runs, the parent of PostgreSQL and the API. Its start is a state machine (API_START_MOVES):
// preparing → [initializing] → checking → [restoring | backing_up] → postgres_starting → [migrating]
// → api_starting [→ keychain_waiting → api_starting] → ready | failed, each decision a rule table of
// ApiStartRulesUtils. Before the API starts, the keychain it reads is read: locked, the start waits
// for it (start-waiting.json, read again every KEYCHAIN_WAIT_MS) and goes on once unlocked; none at
// all, it fails saying so after a short wait (D211). A start that
// fails writes start-failure.json, stops what it started and ends the run with 'failed' (exit 0:
// left stopped until the application's Try again); ready, it clears it and watches the API and its
// PostgreSQL — either ending is 'crashed' (exit 1: restarted) — until its service stops it ('stopped').
@Injectable()
export class ApiSupervisorService implements OnApplicationShutdown {
  private readonly logger = new Logger('ApiService');

  private readonly steps: Readonly<Record<ApiStartState, () => Promise<ApiStartState>>> = {
    preparing: () => this.prepare(),
    initializing: () => this.initialize(),
    checking: () => this.checkMigrations(),
    restoring: () => this.restore(),
    backing_up: () => this.backUp(),
    postgres_starting: () => this.startPostgres(),
    migrating: () => this.migrate(),
    api_starting: () => this.startApi(),
    keychain_waiting: () => this.waitForKeychain(),
    ready: () => Promise.resolve('ready'),
    failed: () => Promise.resolve('failed'),
  };

  // What api_starting does, by whether the keychain can be read: the API started, or the wait.
  private readonly apiStarts: Readonly<Record<`${boolean}`, () => Promise<ApiStartState>>> = {
    true: () => this.launchApi(),
    false: () => Promise.resolve('keychain_waiting'),
  };

  // What follows a start, by the state it ended in: ready, the API watched; any other, failed.
  private readonly afterStart: Readonly<Record<ApiStartState, () => Promise<ApiServiceEnd>>> = {
    preparing: () => this.ended('failed'),
    initializing: () => this.ended('failed'),
    checking: () => this.ended('failed'),
    restoring: () => this.ended('failed'),
    backing_up: () => this.ended('failed'),
    postgres_starting: () => this.ended('failed'),
    migrating: () => this.ended('failed'),
    api_starting: () => this.ended('failed'),
    keychain_waiting: () => this.ended('failed'),
    ready: () => this.watch(),
    failed: () => this.ended('failed'),
  };

  private readonly run: ApiStartRun = {
    facts: { clusterExists: false, failure: null, applied: null },
    check: { bundled: [], pending: [], unknown: [] },
    socketFolder: '',
    port: 0,
    backup: null,
  };

  // Its service stopping it: the end of the run it watches.
  private stopped: () => void = () => undefined;
  private readonly stopping = new Promise<'stopped'>((resolve) => {
    this.stopped = () => resolve('stopped');
  });

  constructor(
    @Inject(API_SERVICE_PATHS) private readonly paths: ApiServicePaths,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
    @Inject(API_SERVICE_VERSION) private readonly version: string,
    private readonly rules: ApiStartRulesUtils,
    private readonly files: ApiFilesUtils,
    private readonly sockets: SocketFolderUtils,
    private readonly ports: ApiPortUtils,
    private readonly clusters: ClusterUtils,
    private readonly backups: BackupsUtils,
    private readonly migrations: MigrationsUtils,
    private readonly environments: ApiEnvironmentUtils,
    private readonly postgres: PostgresServer,
    private readonly api: ApiProcess,
    private readonly keychain: ApiKeychain,
    private readonly pause: PauseUtils,
  ) {}

  async runService(): Promise<ApiServiceEnd> {
    const ended = await this.start();
    return this.afterStart[ended]();
  }

  // From preparing to ready or failed, each move one the machine has.
  async start(): Promise<ApiStartState> {
    let state: ApiStartState = 'preparing';
    while (!API_START_ENDS.includes(state)) {
      const next = await this.step(state);
      this.rules.assertMove(state, next);
      this.logger.log(`${state} → ${next}`);
      state = next;
    }
    return state;
  }

  // Its service stopping it (SIGTERM): the API first, then PostgreSQL.
  async onApplicationShutdown(): Promise<void> {
    this.stopped();
    await this.api.stop();
    await this.postgres.stop();
  }

  private async step(state: ApiStartState): Promise<ApiStartState> {
    try {
      return await this.steps[state]();
    } catch (error) {
      await this.fail(state, error);
      return 'failed';
    }
  }

  // What failed written for the application, and what was started stopped.
  private async fail(state: ApiStartState, error: unknown): Promise<void> {
    const failure = this.rules.failureOf(state, error, this.run.backup);
    this.logger.error(`${state} failed (${failure.kind}): ${failure.firstLine}`);
    await this.api.stop();
    await this.postgres.stop();
    await this.files.writeFailure(this.paths, failure);
  }

  // The folders, a PostgreSQL left running stopped, the socket's folder, the port — chosen once, kept
  // in endpoint.json —, and what the last start left.
  private async prepare(): Promise<ApiStartState> {
    await mkdir(this.paths.apiDir, { recursive: true, mode: 0o700 });
    await mkdir(this.paths.backupsDir, { recursive: true, mode: 0o700 });
    // What a service stopped while it waited for the keychain left: this start says its own.
    await this.files.clearWaiting(this.paths);
    await this.postgres.stopLeftover(this.paths);
    this.run.socketFolder = await this.sockets.folderOf(this.host);
    this.run.port = await this.portKept();
    this.run.facts = {
      clusterExists: this.files.clusterExists(this.paths),
      failure: this.files.failure(this.paths),
      applied: this.files.applied(this.paths),
    };
    return this.rules.afterPreparing(this.run.facts);
  }

  // The port kept, written again with the version starting it.
  private async portKept(): Promise<number> {
    const port = await this.ports.keptOr(this.files.endpoint(this.paths));
    await this.files.writeEndpoint(this.paths, this.ports.endpointOf(port, this.version));
    return port;
  }

  private async initialize(): Promise<ApiStartState> {
    await this.clusters.initialize(this.paths, this.host.user);
    return 'checking';
  }

  // The bundle's migrations against migrations.json: a newer database refused.
  private async checkMigrations(): Promise<ApiStartState> {
    const applied = this.run.facts.applied?.migrations ?? [];
    this.run.check = this.rules.checkOf(await this.migrations.bundled(this.paths), applied);
    assertNoRefusal(this.rules.refusalOfCheck(this.run.check));
    return this.rules.afterChecking({ facts: this.run.facts, check: this.run.check });
  }

  // The copy taken before the migration that failed, put back: the API never ran since.
  private async restore(): Promise<ApiStartState> {
    const backup = assertFound(
      this.run.facts.failure?.backup,
      () => new ApiStartFailed('migration', START_SAID.migrationFailed),
    );
    await this.backups.restore(this.paths, backup);
    this.run.backup = backup;
    return 'postgres_starting';
  }

  private async backUp(): Promise<ApiStartState> {
    this.run.backup = await this.backups.take(this.paths, new Date());
    return 'postgres_starting';
  }

  private async startPostgres(): Promise<ApiStartState> {
    await this.postgres.start(this.paths, this.run.socketFolder);
    return this.rules.afterPostgres(this.run.check);
  }

  private async migrate(): Promise<ApiStartState> {
    const result = await this.migrations.deploy(
      this.paths,
      this.environments.migrationOf(this.host, this.paths, this.run.socketFolder),
    );
    assertNoRefusal(this.migrations.refusalOf(result));
    // The failure of the start before is over once its migration passed, not once the API is ready: a
    // start stopped between the two — waiting for the keychain — would put the copy back over the
    // cluster migrated. Cleared before the migrations are written: stopped here, the next start only
    // finds them applied.
    await this.files.clearFailure(this.paths);
    await this.files.writeApplied(this.paths, { migrations: this.run.check.bundled });
    return 'api_starting';
  }

  // The keychain the API reads, read first: locked, the start waits for it.
  private startApi(): Promise<ApiStartState> {
    return this.apiStarts[`${this.keychain.refusalOf() === null}`]();
  }

  // Until the keychain can be read: what is waited for written for the application, then removed. A
  // machine with none fails the start once it was waited for KEYCHAIN_MISSING_MS (D211), by the read
  // that ended the wait.
  private async waitForKeychain(): Promise<ApiStartState> {
    let wait = this.rules.keychainWaitOf(null, this.keychain.refusalOf(), Date.now());
    const firstLine = this.rules.firstLineOf(wait.refusal?.said ?? API_SAID.waitingKeychain);
    await this.files.writeWaiting(this.paths, { for: 'keychain', firstLine });
    this.logger.log(`${API_SAID.waitingKeychain}: ${firstLine}`);
    await this.pause.until(() => {
      wait = this.rules.keychainWaitOf(wait, this.keychain.refusalOf(), Date.now());
      return this.rules.keychainWaitIsOver(wait, Date.now());
    }, KEYCHAIN_WAIT_MS);
    await this.files.clearWaiting(this.paths);
    assertNoRefusal(this.rules.keychainRefusalOf(wait.refusal));
    return 'api_starting';
  }

  private async launchApi(): Promise<ApiStartState> {
    assertNoRefusal(await this.ports.refusalOf(this.run.port));
    await this.api.start(
      {
        file: this.paths.node,
        args: [this.paths.apiMain],
        env: this.environments.apiOf(this.host, this.paths, this.run.port, this.run.socketFolder),
      },
      this.run.port,
    );
    await this.files.clearFailure(this.paths);
    return 'ready';
  }

  private ended(end: ApiServiceEnd): Promise<ApiServiceEnd> {
    return Promise.resolve(end);
  }

  // Ready: until the API or PostgreSQL ends — both restarted by the service, the one left stopped first:
  // an API without its database answers nothing — or the service stops.
  async watch(): Promise<ApiServiceEnd> {
    const end = await Promise.race([
      this.api.ended().then(() => 'crashed' as const),
      this.postgres.ended().then(() => 'crashed' as const),
      this.stopping,
    ]);
    await this.api.stop();
    await this.postgres.stop();
    return end;
  }
}

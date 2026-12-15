#!/usr/bin/env node
/**
 * This machine's API for the end-to-end tests' local stack (D184), started on a home of the
 * test's own: its service as Tillerly Desktop runs it, a real PostgreSQL and the API the installer
 * carries, its secrets in the tests' keychain — nothing of the machine's own touched. It ends with
 * SIGTERM.
 *
 * This machine's API for the end-to-end tests' local stack (D184): the API's service, as Tillerly
 * Desktop runs it — the real supervisor of the desktop's build (apps/desktop/dist), a real PostgreSQL
 * 18.6 of @embedded-postgres made by initdb with the API's own role of fewer privileges
 * (`tillerly_api`), and the API as the installer carries it — the desktop's bundle/api: the API's
 * bundle (the Runner's protocol bundled in by its alias), its staged packages, its Prisma CLI and its schema, migrations and configuration —,
 * its migrations applied by that CLI and the repository's schema engine, the API started in production
 * with its secrets in a keychain —, on a machine of the test's own:
 *
 *   node local-api-bench.mts <home> <the staged API's folder, bundle/api>
 *
 *   <home>/data            the application's folder (TILLERLY_DATA_DIR of the app under test): api/
 *                          (the cluster, endpoint.json, start-failure.json), backups/
 *   <home>/run             the user's runtime folder: PostgreSQL's socket in run/tillerly, never the
 *                          person's own temporary folder, where an installed Tillerly's would be
 *   <home>/keychain.json   the end-to-end tests' keychain (TILLERLY_TEST_KEYCHAIN): the API makes its
 *                          secrets there, the application reads the local secret there
 *
 * Its host says Linux, as the service's own tests' does, so that the socket's folder is <home>/run's. The service's
 * own environment never hands the test keychain to the API (ApiEnvironmentUtils, tested): the bench
 * adds it, the one difference from the installed application's API. PostgreSQL's binaries and the
 * schema engine are the installed tree's: npm run package stages them by architecture, outside
 * bundle/api. It ends with SIGTERM, the API then
 * PostgreSQL stopped. Run by Node as it is: its types are stripped.
 */
import 'reflect-metadata';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { userInfo } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RunnerHost } from '../../src/config/config.interface.js';
import type { ApiServicePaths } from '../../src/service/api/api-service.interface.js';

const DESKTOP = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const ROOT = resolve(DESKTOP, '..', '..');
const NODE_MODULES = join(ROOT, 'node_modules');
const TEST_KEYCHAIN = 'TILLERLY_TEST_KEYCHAIN';

// The desktop's build, by its compiled files (its tsc's dist/desktop/src, D200): the bench is no
// module of the desktop, and the sources are TypeScript with decorators, which Node does not strip.
const load = createRequire(import.meta.url);
const built = <T,>(path: string): T => load(join(DESKTOP, 'dist', 'desktop', 'src', path)) as T;
const { ApiSupervisorService } = built<
  typeof import('../../src/service/api/api-supervisor.service.js')
>('service/api/api-supervisor.service.js');
const { ApiEnvironmentUtils } = built<
  typeof import('../../src/service/api/utils/api-environment.utils.js')
>('service/api/utils/api-environment.utils.js');
const { ApiFilesUtils } = built<typeof import('../../src/service/api/utils/api-files.utils.js')>(
  'service/api/utils/api-files.utils.js',
);
const { ApiPathsUtils } = built<typeof import('../../src/service/api/utils/api-paths.utils.js')>(
  'service/api/utils/api-paths.utils.js',
);
const { ApiPortUtils } = built<typeof import('../../src/service/api/utils/api-port.utils.js')>(
  'service/api/utils/api-port.utils.js',
);
const { ApiStartRulesUtils } = built<
  typeof import('../../src/service/api/utils/api-start-rules.utils.js')
>('service/api/utils/api-start-rules.utils.js');
const { BackupsUtils } = built<typeof import('../../src/service/api/utils/backups.utils.js')>(
  'service/api/utils/backups.utils.js',
);
const { ClusterUtils } = built<typeof import('../../src/service/api/utils/cluster.utils.js')>(
  'service/api/utils/cluster.utils.js',
);
const { MigrationsUtils } = built<typeof import('../../src/service/api/utils/migrations.utils.js')>(
  'service/api/utils/migrations.utils.js',
);
const { ServiceChildUtils } = built<
  typeof import('../../src/service/api/utils/service-child.utils.js')
>('service/api/utils/service-child.utils.js');
const { SocketFolderUtils } = built<
  typeof import('../../src/service/api/utils/socket-folder.utils.js')
>('service/api/utils/socket-folder.utils.js');
const { ApiKeychain } = built<typeof import('../../src/service/api/api-keychain.port.js')>(
  'service/api/api-keychain.port.js',
);
const { ProcessApi } = built<typeof import('../../src/service/api/process-api.adapter.js')>(
  'service/api/process-api.adapter.js',
);
const { ProcessPostgresServer } = built<
  typeof import('../../src/service/api/process-postgres-server.adapter.js')
>('service/api/process-postgres-server.adapter.js');
const { JsonFileService } = built<typeof import('../../src/common/json-file.service.js')>(
  'common/json-file.service.js',
);
const { EnvironmentUtils } = built<typeof import('../../src/common/utils/environment.utils.js')>(
  'common/utils/environment.utils.js',
);
const { ErrorUtils } = built<typeof import('../../src/common/utils/error.utils.js')>(
  'common/utils/error.utils.js',
);
const { PauseUtils } = built<typeof import('../../src/common/utils/pause.utils.js')>(
  'common/utils/pause.utils.js',
);
const { ProcessUtils } = built<typeof import('../../src/common/utils/process.utils.js')>(
  'common/utils/process.utils.js',
);

const home = resolve(process.argv[2] ?? '');
const staged = resolve(process.argv[3] ?? '');
const dataDir = join(home, 'data');
const runtimeDir = join(home, 'run');
const keychain = join(home, 'keychain.json');
const version = (
  JSON.parse(readFileSync(join(DESKTOP, 'package.json'), 'utf8')) as { version: string }
).version;

mkdirSync(runtimeDir, { recursive: true, mode: 0o700 });

const engines = join(NODE_MODULES, '@prisma', 'engines');
const laidOut = new ApiPathsUtils().pathsOf(process.execPath, dataDir, join(home, 'res', 'x'));
const paths: ApiServicePaths = {
  node: laidOut.node,
  dataDir: laidOut.dataDir,
  apiDir: laidOut.apiDir,
  cluster: laidOut.cluster,
  clusterDraft: laidOut.clusterDraft,
  endpointFile: laidOut.endpointFile,
  failureFile: laidOut.failureFile,
  waitingFile: laidOut.waitingFile,
  migrationsFile: laidOut.migrationsFile,
  backupsDir: laidOut.backupsDir,
  postgresBin: join(
    NODE_MODULES,
    '@embedded-postgres',
    `${process.platform}-${process.arch}`,
    'native',
    'bin',
  ),
  // The staged API's own: its bundle, its Prisma CLI and its prisma/ (stage-api.mjs).
  apiMain: join(staged, 'dist', 'app', 'main.js'),
  prismaCli: join(staged, 'node_modules', 'prisma', 'build', 'index.js'),
  prismaDir: join(staged, 'prisma'),
  schemaEngine: join(
    engines,
    readdirSync(engines).find((name) => name.startsWith('schema-engine-')) ?? '',
  ),
};
const host: RunnerHost = {
  platform: 'linux',
  homeDir: home,
  uid: userInfo().uid,
  user: userInfo().username,
  node: process.execPath,
  bundleDir: DESKTOP,
  environment: {
    PATH: process.env.PATH,
    HOME: home,
    USER: process.env.USER,
    LANG: 'en_US.UTF-8',
    XDG_RUNTIME_DIR: runtimeDir,
  },
};

// The end-to-end tests' keychain, a file the bench made: never locked, so the start never waits for it.
class BenchKeychain extends ApiKeychain {
  refusalOf(): string | null {
    return null;
  }
}

// The installed service's environment of the API, and the test keychain beside it — the bench's alone.
class BenchEnvironmentUtils extends ApiEnvironmentUtils {
  apiOf(
    ...given: Parameters<InstanceType<typeof ApiEnvironmentUtils>['apiOf']>
  ): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(super.apiOf(given[0], given[1], given[2], given[3])).concat([
        [TEST_KEYCHAIN, keychain],
      ]),
    );
  }
}

const pause = new PauseUtils();
const processes = new ProcessUtils(pause);
const rules = new ApiStartRulesUtils(new ErrorUtils());
const ports = new ApiPortUtils();
const environments = new BenchEnvironmentUtils(new EnvironmentUtils());
const children = new ServiceChildUtils(pause);
const supervisor = new ApiSupervisorService(
  paths,
  host,
  version,
  rules,
  new ApiFilesUtils(new JsonFileService()),
  new SocketFolderUtils(processes),
  ports,
  new ClusterUtils(processes, rules),
  new BackupsUtils(),
  new MigrationsUtils(processes, rules),
  environments,
  new ProcessPostgresServer(children, environments, rules, pause),
  new ProcessApi(children, ports, rules),
  new BenchKeychain(),
  pause,
);

process.on('SIGTERM', () => void supervisor.onApplicationShutdown());
const ended = await supervisor.runService();
process.stdout.write(`The local API's service ended: ${ended}\n`);
process.exit(0);

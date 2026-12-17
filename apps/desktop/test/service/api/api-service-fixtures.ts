import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir, userInfo } from 'node:os';
import { join, resolve } from 'node:path';
import { JsonFileService } from '../../../src/common/json-file.service';
import { EnvironmentUtils } from '../../../src/common/utils/environment.utils';
import { ErrorUtils } from '../../../src/common/utils/error.utils';
import { PauseUtils } from '../../../src/common/utils/pause.utils';
import { ProcessUtils } from '../../../src/common/utils/process.utils';
import type { RunnerHost } from '../../../src/config/config.interface';
import type {
  ApiServicePaths,
  KeychainRefusal,
} from '../../../src/service/api/api-service.interface';
import { ApiSupervisorService } from '../../../src/service/api/api-supervisor.service';
import { ApiKeychain } from '../../../src/service/api/api-keychain.port';
import { ProcessApi } from '../../../src/service/api/process-api.adapter';
import { ProcessPostgresServer } from '../../../src/service/api/process-postgres-server.adapter';
import { ApiEnvironmentUtils } from '../../../src/service/api/utils/api-environment.utils';
import { ApiFilesUtils } from '../../../src/service/api/utils/api-files.utils';
import { ApiPathsUtils } from '../../../src/service/api/utils/api-paths.utils';
import { ApiPortUtils } from '../../../src/service/api/utils/api-port.utils';
import { ApiStartRulesUtils } from '../../../src/service/api/utils/api-start-rules.utils';
import { BackupsUtils } from '../../../src/service/api/utils/backups.utils';
import { ClusterUtils } from '../../../src/service/api/utils/cluster.utils';
import { MigrationsUtils } from '../../../src/service/api/utils/migrations.utils';
import { ServiceChildUtils } from '../../../src/service/api/utils/service-child.utils';
import { SocketFolderUtils } from '../../../src/service/api/utils/socket-folder.utils';

// The API's service on a real PostgreSQL (D184): the binaries of @embedded-postgres for this machine,
// the repository's Prisma CLI and schema engine, a schema and migrations of the test's own, the
// configuration the installer ships (scripts/api-prisma.config.mjs), and a fake API — a script that
// listens on its port and writes the environment it was given —, all in a temporary folder short
// enough for PostgreSQL's socket. Nothing of the machine running the tests is touched.

const ROOT = resolve(__dirname, '..', '..', '..', '..', '..');
const NODE_MODULES = join(ROOT, 'node_modules');
// The bench of the API's service's specs on a real PostgreSQL (D184), told above: its machine,
// keychain and supervisor built as the module builds it. First, this machine's PostgreSQL binaries.
export const POSTGRES_BIN = join(
  NODE_MODULES,
  '@embedded-postgres',
  `${process.platform}-${process.arch}`,
  'native',
  'bin',
);
// Whether this machine has PostgreSQL's binaries: npm installs those of its platform only.
export const POSTGRES_HERE = existsSync(join(POSTGRES_BIN, 'postgres'));
const ENGINES = join(NODE_MODULES, '@prisma', 'engines');
const SHIPPED_CONFIG = resolve(__dirname, '..', '..', '..', 'scripts', 'api-prisma.config.mjs');

// The migrations a test gives its bundle: a table, a column more, and a third one — refused by
// PostgreSQL in its bad form, applied in its good one, under the same name: a failure that passes on
// Try again.
export type Migration = 'init' | 'more' | 'bad' | 'later';
const LATER = '20260103000000_later';
const MIGRATIONS: Readonly<Record<Migration, [string, string]>> = {
  init: ['20260101000000_init', 'CREATE TABLE "things" ("id" TEXT NOT NULL PRIMARY KEY);'],
  more: ['20260102000000_more', 'ALTER TABLE "things" ADD COLUMN "name" TEXT;'],
  bad: [LATER, 'ALTER TABLE "nothing_here" ADD COLUMN "note" TEXT;'],
  later: [LATER, 'ALTER TABLE "things" ADD COLUMN "note" TEXT;'],
};
export const MIGRATION_NAMES: Readonly<Record<Migration, string>> = {
  init: MIGRATIONS.init[0],
  more: MIGRATIONS.more[0],
  bad: MIGRATIONS.bad[0],
  later: MIGRATIONS.later[0],
};

const SCHEMA = `datasource db {
  provider = "postgresql"
}

model Thing {
  id String @id
  @@map("things")
}
`;

// The fake API: listens on TILLERLY_PORT, writes what it was given, and refuses to start when the test
// left a file asking it to.
const FAKE_API = `
const { createServer } = require('node:http');
const { existsSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const dir = process.env.TILLERLY_DATA_DIR;
if (existsSync(join(dir, 'refuse'))) {
  console.error('Error: the fake API refused to start');
  process.exit(3);
}
writeFileSync(join(dir, 'given.json'), JSON.stringify({ env: process.env, pid: process.pid }));
const server = createServer((request, response) => response.end('ok'));
server.listen(Number(process.env.TILLERLY_PORT), '127.0.0.1');
process.on('SIGTERM', () => server.close(() => process.exit(0)));
`;

// The application's version the bench's service starts the API as.
export const BENCH_VERSION = '0.5.1';

// The system's keychain as a test holds it: open, or refused — locked, or missing — with the
// keychain's words, each read counted.
export class KeychainForTests extends ApiKeychain {
  refusal: KeychainRefusal | null = null;
  reads = 0;

  refusalOf(): KeychainRefusal | null {
    this.reads += 1;
    return this.refusal;
  }
}

export interface ApiServiceBench {
  root: string;
  paths: ApiServicePaths;
  host: RunnerHost;
  runtimeDir: string;
  keychain: KeychainForTests;
  supervisor: () => ApiSupervisorService;
  bundle: (migrations: readonly Migration[]) => Promise<void>;
  // What PostgreSQL in single-user mode says of statements run on the database tillerly as a role
  // (SET ROLE), PostgreSQL stopped: its errors, one a line.
  singleUserAs: (role: string, statements: readonly string[]) => string;
  remove: () => Promise<void>;
}

const schemaEngineIn = (folder: string): string =>
  join(folder, readdirSync(folder).find((name) => name.startsWith('schema-engine-')) ?? '');

// A machine of the test's own: the application's folder, the user's runtime folder (Linux's, so that
// the socket's folder is the test's), the bundle's prisma folder and the fake API.
export const benchOf = async (): Promise<ApiServiceBench> => {
  const root = await mkdtemp(join(tmpdir(), 'tl2-'));
  const runtimeDir = join(root, 'run');
  await mkdir(runtimeDir, { mode: 0o700 });
  const bundled = join(root, 'bundle');
  await mkdir(join(bundled, 'prisma', 'migrations'), { recursive: true });
  await writeFile(join(bundled, 'prisma', 'schema.prisma'), SCHEMA);
  await copyFile(SHIPPED_CONFIG, join(bundled, 'prisma', 'prisma.config.mjs'));
  await writeFile(join(bundled, 'api.js'), FAKE_API);
  const dataDir = join(root, 'app');
  const laidOut = new ApiPathsUtils().pathsOf(process.execPath, dataDir, join(root, 'res', 'x'));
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
    postgresBin: POSTGRES_BIN,
    apiMain: join(bundled, 'api.js'),
    prismaCli: join(NODE_MODULES, 'prisma', 'build', 'index.js'),
    prismaDir: join(bundled, 'prisma'),
    schemaEngine: schemaEngineIn(ENGINES),
  };
  const host: RunnerHost = {
    platform: 'linux',
    homeDir: root,
    uid: userInfo().uid,
    user: userInfo().username,
    node: process.execPath,
    bundleDir: join(root, 'bundle'),
    environment: {
      PATH: process.env.PATH,
      HOME: root,
      USER: process.env.USER,
      XDG_RUNTIME_DIR: runtimeDir,
      GITHUB_TOKEN: 'ghp_secret',
      DATABASE_URL: 'postgresql://someone:secret@example/acme',
    },
  };
  const keychain = new KeychainForTests();
  return {
    root,
    paths,
    host,
    runtimeDir,
    keychain,
    supervisor: () => supervisorOf(paths, host, keychain),
    bundle: async (migrations) => {
      const folder = join(bundled, 'prisma', 'migrations');
      await rm(folder, { recursive: true, force: true });
      await mkdir(folder);
      for (const migration of migrations) {
        const [name, sql] = MIGRATIONS[migration];
        await mkdir(join(folder, name));
        await writeFile(join(folder, name, 'migration.sql'), sql);
      }
    },
    singleUserAs: (role, statements) =>
      spawnSync(join(POSTGRES_BIN, 'postgres'), ['--single', '-D', paths.cluster, 'tillerly'], {
        env: {},
        input: [`SET ROLE ${role};`].concat(statements, ['']).join('\n'),
        encoding: 'utf8',
      }).stderr,
    remove: () => rm(root, { recursive: true, force: true }),
  };
};

// The supervisor built as its module builds it, every part real.
export const supervisorOf = (
  paths: ApiServicePaths,
  host: RunnerHost,
  keychain: ApiKeychain,
): ApiSupervisorService => {
  const pause = new PauseUtils();
  const processes = new ProcessUtils(pause);
  const rules = new ApiStartRulesUtils(new ErrorUtils());
  const ports = new ApiPortUtils();
  const environments = new ApiEnvironmentUtils(new EnvironmentUtils());
  const children = new ServiceChildUtils(pause);
  return new ApiSupervisorService(
    paths,
    host,
    BENCH_VERSION,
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
    keychain,
    pause,
  );
};

import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { Client } from 'pg';
import { z } from 'zod';
import { startProcess, stopProcess, waitForUrl } from '../../stack/processes';
import { ROOT } from '../../stack/stack.constants';
import { dataDirOf } from './runner-app';
import type {
  CarriedRunnerRun,
  FailedMachine,
  FailedStart,
  LocalStack,
  WaitingMachine,
} from './support.interface';
import type { LocalDatabaseRole } from './support.types';

// The local stack: Tillerly on this machine as the installed application runs it — the API's
// service, its real supervisor, a PostgreSQL 18.6 made by initdb with its two roles, the API as the
// installer carries it (bundle/api, its bundle, packages, Prisma CLI and migrations) in production
// with its secrets in the end-to-end tests' keychain — started by the desktop's own bench
// (apps/desktop/e2e/support/local-api-bench.mts, by its path: the tests import no package, D131) on a
// home of the test's own. Never the member's keychain, ~/.tillerly nor the application's folder.
// Started by the spec that needs it, in its beforeAll, beside the stack of every spec.

const BENCH = resolve(ROOT, 'apps', 'desktop', 'e2e', 'support', 'local-api-bench.mts');
// The API as the installer carries it, which the global setup staged (global-setup.ts, npm run
// bundle:api), copied into the test's home before it starts: outside this repository, where Node
// would find what the installed application has not — apps/runner/package.json's own exports, the
// root's node_modules —, so that an alias of the protocol broken or a package not staged fails this
// stack's specs, not only the built installer.
const STAGED_API = resolve(ROOT, 'apps', 'desktop', 'bundle', 'api');
// The Runner as the application carries it, beside the packages it requires: in the application its
// own node_modules, here the repository's, named to Node (NODE_PATH) and never above the copy.
const CARRIED_RUNNER = resolve(ROOT, 'apps', 'desktop', 'bundle', 'runner');
const PACKAGES = resolve(ROOT, 'node_modules');
const RUNNER_ENDS_MS = 30_000;
// The first start makes the cluster and applies every migration.
const STARTED_MS = 180_000;
const POLL_MS = 250;

const endpointSchema = z.object({ url: z.url() });
const keychainSchema = z.record(z.string(), z.string());

const homeOfTheTest = (): string => mkdtempSync('/tmp/tl-e2e-local-');

const until = async (holds: () => boolean, deadline: number): Promise<void> => {
  while (!holds() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
};

// The local stack — Tillerly whole on this machine as the installed application runs it (D183,
// D184) — for the specs that need it: started and stopped, the local secret its API made (D185), a
// statement as one of its database's roles, and a machine whose API's start waits or failed.
//
// The local stack started, once its API answers: its cluster made and migrated at its first start.
export const startLocalStack = async (): Promise<LocalStack> => {
  const home = homeOfTheTest();
  const staged = join(home, 'staged-api');
  cpSync(STAGED_API, staged, { recursive: true });
  const endpoint = join(dataDirOf(home), 'api', 'endpoint.json');
  const service = startProcess('local-api', process.execPath, [BENCH, home, staged], ROOT, {});
  await until(() => existsSync(endpoint) || service.exitCode !== null, Date.now() + STARTED_MS);
  const url = endpointSchema.parse(JSON.parse(readFileSync(endpoint, 'utf8'))).url;
  await waitForUrl('local-api', `${url}/api/health`, service);
  return {
    home,
    url,
    keychain: join(home, 'keychain.json'),
    socket: join(home, 'run', 'tillerly'),
    service,
  };
};

export const stopLocalStack = async (stack: LocalStack): Promise<void> => {
  await stopProcess(stack.service);
  rmSync(stack.home, { recursive: true, force: true });
};

// The local secret the API made in the tests' keychain at its first start (D185).
export const localSecretOf = (stack: LocalStack): string =>
  keychainSchema.parse(JSON.parse(readFileSync(stack.keychain, 'utf8')))['local-secret'] ?? '';

// A statement of the local PostgreSQL as a role, by peer on its socket — the system's user is mapped
// to both roles.
export const asRole = async <T>(
  stack: LocalStack,
  role: LocalDatabaseRole,
  work: (client: Client) => Promise<T>,
): Promise<T> => {
  const client = new Client({ host: stack.socket, user: role, database: 'tillerly' });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
};

// A machine whose API's start waits for the system's keychain, locked, as its service leaves it while
// it waits: its URL kept on a port nothing listens on yet, start-waiting.json naming why. Unlocked:
// the wait's file removed, as the service removes it when it goes on.
export const waitingMachine = (firstLine: string): WaitingMachine => {
  const home = homeOfTheTest();
  const api = join(dataDirOf(home), 'api');
  mkdirSync(api, { recursive: true });
  writeFileSync(join(api, 'endpoint.json'), JSON.stringify({ url: 'http://127.0.0.1:9' }));
  const waiting = join(api, 'start-waiting.json');
  writeFileSync(waiting, JSON.stringify({ for: 'keychain', firstLine }));
  return { home, unlock: () => rmSync(waiting, { force: true }) };
};

// A machine whose API's start failed, as its service leaves it: its URL kept on a port nothing
// listens on, start-failure.json naming what failed and the copy taken before the migration.
export const failedMachine = (failure: FailedStart): FailedMachine => {
  const home = homeOfTheTest();
  const api = join(dataDirOf(home), 'api');
  mkdirSync(api, { recursive: true });
  const copy = failure.copy === null ? null : join(dataDirOf(home), 'backups', failure.copy);
  writeFileSync(join(api, 'endpoint.json'), JSON.stringify({ url: 'http://127.0.0.1:9' }));
  writeFileSync(
    join(api, 'start-failure.json'),
    JSON.stringify({ kind: failure.kind, firstLine: failure.firstLine, backup: copy }),
  );
  return { home, copy };
};

// The real Runner the application carries, run once to its end on a machine never paired: its folder
// copied outside this repository, where no package.json but its own is above it, as in the installed
// application.
export const runCarriedRunner = (args: string[]): CarriedRunnerRun => {
  const home = homeOfTheTest();
  try {
    const copied = join(home, 'runner');
    cpSync(CARRIED_RUNNER, copied, { recursive: true });
    const ended = spawnSync(process.execPath, [join(copied, 'main.js')].concat(args), {
      cwd: home,
      encoding: 'utf8',
      timeout: RUNNER_ENDS_MS,
      env: {
        HOME: home,
        PATH: '/usr/bin:/bin',
        NODE_PATH: PACKAGES,
        // The Runner sweeps the system's temporary folder at its start: here, the test's own.
        TMPDIR: home,
        TILLERLY_DATA_DIR: dataDirOf(home),
      },
    });
    return { code: ended.status, output: `${ended.stdout}${ended.stderr}` };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
};

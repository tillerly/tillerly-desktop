import { existsSync, statSync } from 'node:fs';
import { chmod, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:net';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  appliedMigrationsSchema,
  endpointSchema,
  startFailureSchema,
  startWaitingSchema,
} from '../../../src/service/api/api-service.validators';
import { KEYCHAIN_MISSING_MS, START_SAID } from '../../../src/service/api/api-service.constants';
import { z } from 'zod';
import {
  type ApiServiceBench,
  BENCH_VERSION,
  benchOf,
  MIGRATION_NAMES,
  POSTGRES_HERE,
} from './api-service-fixtures';

// The API's service's start: on a real PostgreSQL 18 from
// @embedded-postgres in a temporary folder, the real Prisma CLI migrating a schema of the test's own,
// and a fake API. One machine, its starts one after the other as a person's would follow.

const START_MS = 90_000;
const givenSchema = z.object({ env: z.record(z.string(), z.string()), pid: z.number() });

afterEach(() => {
  vi.restoreAllMocks();
});

const read = async <T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> =>
  schema.parse(JSON.parse(await readFile(path, 'utf8')));

describe.runIf(POSTGRES_HERE)("The API's service on a real PostgreSQL", () => {
  let bench: ApiServiceBench;
  let given: string;

  beforeAll(async () => {
    bench = await benchOf();
    given = join(bench.paths.apiDir, 'given.json');
  });

  afterAll(() => bench.remove());

  test(
    "Given a first start, when the service starts, then the cluster is made, migrated, the API started on a free port it keeps, given the interface's environment only — nothing secret, no DATABASE_URL",
    async () => {
      // given
      await bench.bundle(['init']);
      const supervisor = bench.supervisor();

      // when
      const ended = await supervisor.start();

      // then
      expect(ended).toBe('ready');
      const endpoint = await read(bench.paths.endpointFile, endpointSchema);
      expect(endpoint.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      expect(endpoint.version).toBe(BENCH_VERSION);
      expect(await read(bench.paths.migrationsFile, appliedMigrationsSchema)).toEqual({
        migrations: [MIGRATION_NAMES.init],
      });
      expect(existsSync(bench.paths.failureFile)).toBe(false);
      const env = (await read(given, givenSchema)).env;
      const socketFolder = join(bench.runtimeDir, 'tillerly');
      expect(env).toMatchObject({
        TILLERLY_ENV: 'production',
        TILLERLY_SECRETS: 'keychain',
        TILLERLY_PORT: new URL(endpoint.url).port,
        TILLERLY_DATA_DIR: bench.paths.apiDir,
        TILLERLY_DATABASE_SOCKET: socketFolder,
        ELECTRON_RUN_AS_NODE: '1',
      });
      expect(env.DATABASE_URL).toBeUndefined();
      expect(env.GITHUB_TOKEN).toBeUndefined();
      expect(
        Object.keys(env).filter(
          (name) => name.startsWith('TILLERLY_') || name.includes('DATABASE'),
        ),
      ).toEqual(
        expect.arrayContaining([
          'TILLERLY_ENV',
          'TILLERLY_SECRETS',
          'TILLERLY_PORT',
          'TILLERLY_DATA_DIR',
          'TILLERLY_DATABASE_SOCKET',
        ]),
      );
      expect((await readFile(join(bench.paths.cluster, 'pg_hba.conf'), 'utf8')).trim()).toMatch(
        /local all tillerly,tillerly_api peer map=tillerly$/,
      );
      expect(statSync(socketFolder).mode & 0o777).toBe(0o700);
      expect(await readdir(bench.paths.backupsDir)).toEqual([]);

      await supervisor.onApplicationShutdown();
      expect(existsSync(join(bench.paths.cluster, 'postmaster.pid'))).toBe(false);
    },
    START_MS,
  );

  test(
    "Given the cluster made and migrated, when the API's role writes the migrations' table and then drops it, then it may write the rows but never drop, alter or own a table",
    () => {
      // when
      const said = bench.singleUserAs('tillerly_api', [
        `INSERT INTO "things" ("id") VALUES ('acme-1');`,
        `DELETE FROM "things" WHERE "id" = 'acme-1';`,
        'DROP TABLE "things";',
        'ALTER TABLE "things" ADD COLUMN "note" TEXT;',
      ]);

      // then
      expect(said.match(/ERROR:.*/g)).toEqual([
        'ERROR:  must be owner of table things',
        'ERROR:  must be owner of table things',
      ]);
      expect(bench.singleUserAs('tillerly', ['SELECT 1;'])).not.toMatch(/ERROR/);
    },
    START_MS,
  );

  test(
    'Given an endpoint.json written by an earlier version — a URL and no version —, when the service starts, then the port is kept and the version starting it written beside it',
    async () => {
      // given
      const kept = await read(bench.paths.endpointFile, endpointSchema);
      await writeFile(bench.paths.endpointFile, JSON.stringify({ url: kept.url }));
      expect((await read(bench.paths.endpointFile, endpointSchema)).version).toBeNull();
      const supervisor = bench.supervisor();

      // when
      const ended = await supervisor.start();
      await supervisor.onApplicationShutdown();

      // then
      expect(ended).toBe('ready');
      expect(await read(bench.paths.endpointFile, endpointSchema)).toEqual({
        url: kept.url,
        version: BENCH_VERSION,
      });
    },
    START_MS,
  );

  test(
    'Given the system’s keychain locked, when the service starts, then it waits before the API — start-waiting.json naming why, no API started, no failure written —; once unlocked, it starts the API, ready, and the wait’s file is gone',
    async () => {
      // given
      bench.keychain.refusal = {
        kind: 'locked',
        said: "Couldn't access platform storage: Secret Service: unlock prompt was dismissed",
      };
      await rm(given, { force: true });
      const supervisor = bench.supervisor();

      // when
      const started = supervisor.start();
      await expect
        .poll(() => existsSync(bench.paths.waitingFile), { timeout: START_MS })
        .toBe(true);

      // then
      expect(await read(bench.paths.waitingFile, startWaitingSchema)).toEqual({
        for: 'keychain',
        firstLine: "Couldn't access platform storage: Secret Service: unlock prompt was dismissed",
      });
      expect(existsSync(bench.paths.failureFile)).toBe(false);
      expect(existsSync(given)).toBe(false);
      const readsWhileLocked = bench.keychain.reads;

      bench.keychain.refusal = null;
      expect(await started).toBe('ready');
      expect(bench.keychain.reads).toBeGreaterThan(readsWhileLocked);
      expect(existsSync(bench.paths.waitingFile)).toBe(false);
      expect(existsSync(given)).toBe(true);

      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    'Given a Linux with no keychain at all, when the service has waited for one as long as a desktop may take to bring it, then the start fails saying what to install — no API started, the wait’s file gone — instead of waiting for ever (D211)',
    async () => {
      // given
      bench.keychain.refusal = {
        kind: 'missing',
        said: 'Platform failure: DBus error: The name org.freedesktop.secrets was not provided by any .service files',
      };
      await rm(given, { force: true });
      const supervisor = bench.supervisor();

      // when: still waited for at first, then the time a desktop may take is over
      const started = supervisor.start();
      await expect
        .poll(() => existsSync(bench.paths.waitingFile), { timeout: START_MS })
        .toBe(true);
      const late = Date.now() + KEYCHAIN_MISSING_MS;
      vi.spyOn(Date, 'now').mockReturnValue(late);

      // then
      expect(await started).toBe('failed');
      expect(await read(bench.paths.failureFile, startFailureSchema)).toEqual({
        kind: 'api',
        firstLine: START_SAID.noKeychain,
        backup: null,
      });
      expect(existsSync(bench.paths.waitingFile)).toBe(false);
      expect(existsSync(given)).toBe(false);
    },
    START_MS,
  );

  test(
    'Given a keychain waited for while locked longer than one missing is, when it goes missing for a moment — its daemon starting again as the person signs in —, then the start still waits, and goes on once it reads',
    async () => {
      // given
      bench.keychain.refusal = { kind: 'locked', said: 'unlock prompt was dismissed' };
      const supervisor = bench.supervisor();
      const started = supervisor.start();
      await expect
        .poll(() => existsSync(bench.paths.waitingFile), { timeout: START_MS })
        .toBe(true);
      const clock = Date.now.bind(Date);
      vi.spyOn(Date, 'now').mockImplementation(() => clock() + 20 * KEYCHAIN_MISSING_MS);

      // when
      bench.keychain.refusal = {
        kind: 'missing',
        said: 'Platform failure: DBus error: The name is not activatable',
      };
      const readsBefore = bench.keychain.reads;
      await expect
        .poll(() => bench.keychain.reads, { timeout: START_MS })
        .toBeGreaterThan(readsBefore + 1);

      // then
      expect(existsSync(bench.paths.waitingFile)).toBe(true);
      bench.keychain.refusal = null;
      expect(await started).toBe('ready');

      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    'Given a wait for the keychain a service stopped while waiting left, and the keychain open, when the service starts again, then the wait’s file is gone — the window never says it waits while the API is ready —, and the API is ready',
    async () => {
      // given
      bench.keychain.refusal = null;
      await mkdir(bench.paths.apiDir, { recursive: true });
      await writeFile(
        bench.paths.waitingFile,
        JSON.stringify({ for: 'keychain', firstLine: 'unlock prompt was dismissed' }),
      );
      const supervisor = bench.supervisor();

      // when
      const ended = await supervisor.start();

      // then
      expect(ended).toBe('ready');
      expect(existsSync(bench.paths.waitingFile)).toBe(false);

      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    'Given the kept port taken by another program, when the service starts, then it fails as the API, saying so, and PostgreSQL is stopped',
    async () => {
      // given
      const port = Number(new URL((await read(bench.paths.endpointFile, endpointSchema)).url).port);
      const squatter: Server = createServer();
      await new Promise<void>((resolve) => squatter.listen(port, '127.0.0.1', resolve));

      // when
      const ended = await bench.supervisor().start();
      await new Promise<void>((resolve) => squatter.close(() => resolve()));

      // then
      expect(ended).toBe('failed');
      expect(await read(bench.paths.failureFile, startFailureSchema)).toEqual({
        kind: 'api',
        firstLine: START_SAID.portTaken(port),
        backup: null,
      });
      expect(existsSync(join(bench.paths.cluster, 'postmaster.pid'))).toBe(false);
    },
    START_MS,
  );

  test(
    'Given a version with one migration more and three copies already, when the service starts, then the cluster is copied once with PostgreSQL stopped, the last three copies kept, and the cluster migrated',
    async () => {
      // given
      await bench.bundle(['init', 'more']);
      for (const old of ['2020-01-01-000000', '2020-01-02-000000', '2020-01-03-000000']) {
        await mkdir(join(bench.paths.backupsDir, old), { recursive: true });
      }
      const supervisor = bench.supervisor();

      // when
      const ended = await supervisor.start();

      // then
      expect(ended).toBe('ready');
      const backups = await readdir(bench.paths.backupsDir);
      expect(backups).toHaveLength(3);
      expect(backups).not.toContain('2020-01-01-000000');
      const taken = backups.filter((name) => !name.startsWith('2020'));
      expect(taken).toHaveLength(1);
      const copy = join(bench.paths.backupsDir, taken[0] ?? '');
      expect(existsSync(join(copy, 'postgres', 'PG_VERSION'))).toBe(true);
      expect(existsSync(join(copy, 'postgres', 'postmaster.pid'))).toBe(false);
      expect(await read(join(copy, 'migrations.json'), appliedMigrationsSchema)).toEqual({
        migrations: [MIGRATION_NAMES.init],
      });
      expect(await read(bench.paths.migrationsFile, appliedMigrationsSchema)).toEqual({
        migrations: [MIGRATION_NAMES.init, MIGRATION_NAMES.more],
      });
      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    'Given a migration PostgreSQL refuses, when the service starts, then it fails as a migration, its copy named; and Try again, once it can pass, puts the copy back and migrates again, taking no new copy',
    async () => {
      // given
      await bench.bundle(['init', 'more', 'bad']);
      const before = await readdir(bench.paths.backupsDir);

      // when
      const failed = await bench.supervisor().start();

      // then
      expect(failed).toBe('failed');
      const failure = await read(bench.paths.failureFile, startFailureSchema);
      expect(failure.kind).toBe('migration');
      expect(failure.firstLine).toBe(
        `Migration ${MIGRATION_NAMES.bad} failed: ERROR: relation "nothing_here" does not exist`,
      );
      expect(failure.backup).not.toBeNull();
      expect(existsSync(failure.backup ?? '')).toBe(true);
      const copies = await readdir(bench.paths.backupsDir);
      expect(copies).toHaveLength(3);

      // when: Try again, the same migration passing now
      await bench.bundle(['init', 'more', 'later']);
      const supervisor = bench.supervisor();
      const ended = await supervisor.start();

      // then
      expect(ended).toBe('ready');
      expect(existsSync(bench.paths.failureFile)).toBe(false);
      expect(await read(bench.paths.migrationsFile, appliedMigrationsSchema)).toEqual({
        migrations: [MIGRATION_NAMES.init, MIGRATION_NAMES.more, MIGRATION_NAMES.later],
      });
      expect(await readdir(bench.paths.backupsDir)).toEqual(copies);
      expect(before).not.toEqual(copies);
      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    'Given the API ending once ready, when the service watches it, then its run ends as crashed — its service restarts it — and PostgreSQL is stopped',
    async () => {
      // given
      const supervisor = bench.supervisor();
      expect(await supervisor.start()).toBe('ready');
      const watching = supervisor.watch();

      // when
      process.kill((await read(given, givenSchema)).pid, 'SIGKILL');

      // then
      expect(await watching).toBe('crashed');
      expect(existsSync(join(bench.paths.cluster, 'postmaster.pid'))).toBe(false);
    },
    START_MS,
  );

  test(
    'Given PostgreSQL ending once ready, when the service watches it, then its run ends as crashed — its service restarts both — and the API, which would answer nothing, is stopped',
    async () => {
      // given
      const supervisor = bench.supervisor();
      expect(await supervisor.start()).toBe('ready');
      const api = (await read(given, givenSchema)).pid;
      const watching = supervisor.watch();

      // when: an immediate shutdown, as a crash leaves the cluster
      const postmaster = await readFile(join(bench.paths.cluster, 'postmaster.pid'), 'utf8');
      process.kill(Number(postmaster.split('\n')[0]), 'SIGQUIT');

      // then
      expect(await watching).toBe('crashed');
      expect(() => process.kill(api, 0)).toThrow('ESRCH');
    },
    START_MS,
  );

  test(
    'Given an older application on a database a newer one migrated, when the service starts, then it refuses before PostgreSQL starts, no copy taken',
    async () => {
      // given
      await writeFile(
        bench.paths.migrationsFile,
        JSON.stringify({
          migrations: [
            MIGRATION_NAMES.init,
            MIGRATION_NAMES.more,
            MIGRATION_NAMES.later,
            '20270101000000_newer',
          ],
        }),
      );

      // when
      const ended = await bench.supervisor().start();

      // then
      expect(ended).toBe('failed');
      expect(await read(bench.paths.failureFile, startFailureSchema)).toEqual({
        kind: 'migration',
        firstLine: START_SAID.newerDatabase,
        backup: null,
      });
      expect(existsSync(join(bench.paths.cluster, 'postmaster.pid'))).toBe(false);
    },
    START_MS,
  );
});

describe.runIf(POSTGRES_HERE)("The API's service's first start", () => {
  let bench: ApiServiceBench;

  beforeAll(async () => {
    bench = await benchOf();
  });

  afterAll(() => bench.remove());

  test(
    'Given the first migration refused on a cluster just made, when Try again runs a fixed build, then the cluster — which holds no data — is made again and migrated',
    async () => {
      // given
      await bench.bundle(['bad']);
      expect(await bench.supervisor().start()).toBe('failed');
      expect(await read(bench.paths.failureFile, startFailureSchema)).toMatchObject({
        kind: 'migration',
        backup: null,
      });

      // when
      await bench.bundle(['init']);
      const supervisor = bench.supervisor();
      const ended = await supervisor.start();

      // then
      expect(ended).toBe('ready');
      expect(await read(bench.paths.migrationsFile, appliedMigrationsSchema)).toEqual({
        migrations: [MIGRATION_NAMES.init],
      });
      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    'Given a migration that failed, its copy kept, when Try again migrates and then waits for the keychain, then the failure is over before the wait — a start stopped here and begun again finds its migrations applied, and puts no copy back',
    async () => {
      // given
      await bench.bundle(['init', 'bad']);
      expect(await bench.supervisor().start()).toBe('failed');
      expect((await read(bench.paths.failureFile, startFailureSchema)).backup).not.toBeNull();
      await bench.bundle(['init', 'more']);
      bench.keychain.refusal = { kind: 'locked', said: 'unlock prompt was dismissed' };
      const supervisor = bench.supervisor();

      // when
      const started = supervisor.start();
      await expect
        .poll(() => existsSync(bench.paths.waitingFile), { timeout: START_MS })
        .toBe(true);

      // then
      expect(existsSync(bench.paths.failureFile)).toBe(false);
      expect(await read(bench.paths.migrationsFile, appliedMigrationsSchema)).toEqual({
        migrations: [MIGRATION_NAMES.init, MIGRATION_NAMES.more],
      });

      bench.keychain.refusal = null;
      expect(await started).toBe('ready');
      await supervisor.onApplicationShutdown();
    },
    START_MS,
  );

  test(
    "Given the socket's folder readable by others, when the service starts, then PostgreSQL's socket is not put there: the start fails as PostgreSQL",
    async () => {
      // given
      await chmod(join(bench.runtimeDir, 'tillerly'), 0o755);

      // when
      const ended = await bench.supervisor().start();

      // then
      expect(ended).toBe('failed');
      expect(await read(bench.paths.failureFile, startFailureSchema)).toEqual({
        kind: 'postgres',
        firstLine: START_SAID.socketFolderUnsafe(join(bench.runtimeDir, 'tillerly')),
        backup: null,
      });
      await chmod(join(bench.runtimeDir, 'tillerly'), 0o700);
    },
    START_MS,
  );
});

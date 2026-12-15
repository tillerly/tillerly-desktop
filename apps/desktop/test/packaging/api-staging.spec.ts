import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  sizeOf,
  stageModules,
  stagePostgres,
  stageSchemaEngine,
} from '../../scripts/api-staging.mjs';
import type { ApiServicePaths } from '../../src/service/api/api-service.interface';
import {
  type ApiServiceBench,
  benchOf,
  POSTGRES_HERE,
  supervisorOf,
} from '../service/api/api-service-fixtures';

// What the installer carries of the local edition's API, staged as npm run package
// stages it, then run: PostgreSQL's binaries pruned, the Prisma CLI staged to its minimum with the
// schema engine beside it — the cluster made, started and migrated by them alone.

const REPOSITORY = resolve(__dirname, '..', '..', '..', '..');
const STAGE_MS = 180_000;

describe.runIf(POSTGRES_HERE)("The API's staged runtime", () => {
  let staged: string;
  let bench: ApiServiceBench;

  beforeAll(async () => {
    staged = await mkdtemp(join(tmpdir(), 'tl2-stage-'));
    bench = await benchOf();
  }, STAGE_MS);

  afterAll(async () => {
    await rm(staged, { recursive: true, force: true });
    await bench.remove();
  });

  test(
    "Given the API's dependencies and the Prisma CLI staged, when node_modules is read, then it holds what runs and nothing of the build machine's engine, of other databases' runtimes, of types or of Prisma's embedded database",
    () => {
      const { packages } = stageModules({
        repository: REPOSITORY,
        out: join(staged, 'node_modules'),
      });
      const modules = join(staged, 'node_modules');

      expect(packages).toBeGreaterThan(50);
      expect(existsSync(join(modules, '@nestjs', 'core', 'package.json'))).toBe(true);
      expect(existsSync(join(modules, 'prisma', 'build', 'index.js'))).toBe(true);
      expect(
        readdirSync(join(modules, '@prisma', 'engines')).some((name) =>
          name.startsWith('schema-engine-'),
        ),
      ).toBe(false);
      expect(readdirSync(join(modules, '@prisma', 'client', 'runtime')).sort()).toEqual([
        'client.js',
        'query_compiler_fast_bg.postgresql.js',
        'query_compiler_fast_bg.postgresql.wasm-base64.js',
      ]);
      expect(
        readdirSync(join(modules, 'prisma', 'build')).some((name) =>
          name.startsWith('query_compiler_'),
        ),
      ).toBe(false);
      expect(existsSync(join(modules, '@electric-sql'))).toBe(false);
      expect(existsSync(join(modules, '@types'))).toBe(false);
      expect(existsSync(join(modules, '@prisma', 'dev', 'dist', 'runtime-assets'))).toBe(false);
      expect(existsSync(join(modules, '@nestjs', 'core', 'index.d.ts'))).toBe(false);
      expect(existsSync(join(modules, '@nestjs', 'core', 'LICENSE'))).toBe(true);
    },
    STAGE_MS,
  );

  test(
    "Given PostgreSQL's binaries pruned and the schema engine staged for this machine, when the API's service starts on them with the staged Prisma CLI, then the cluster is made, migrated and the API ready",
    async () => {
      // given
      const sizes = stagePostgres({
        repository: REPOSITORY,
        platform: process.platform,
        arch: process.arch,
        out: join(staged, 'postgres'),
      });
      await stageSchemaEngine({
        repository: REPOSITORY,
        platform: process.platform,
        arch: process.arch,
        out: join(staged, 'prisma'),
      });
      await bench.bundle(['init', 'more']);
      const paths: ApiServicePaths = {
        node: bench.paths.node,
        dataDir: bench.paths.dataDir,
        apiDir: bench.paths.apiDir,
        cluster: bench.paths.cluster,
        clusterDraft: bench.paths.clusterDraft,
        endpointFile: bench.paths.endpointFile,
        failureFile: bench.paths.failureFile,
        waitingFile: bench.paths.waitingFile,
        migrationsFile: bench.paths.migrationsFile,
        backupsDir: bench.paths.backupsDir,
        postgresBin: join(staged, 'postgres', 'bin'),
        apiMain: bench.paths.apiMain,
        prismaCli: join(staged, 'node_modules', 'prisma', 'build', 'index.js'),
        prismaDir: bench.paths.prismaDir,
        schemaEngine: join(staged, 'prisma', 'schema-engine'),
      };
      const supervisor = supervisorOf(paths, bench.host, bench.keychain);

      // when
      const ended = await supervisor.start();

      // then
      expect(sizes.to).toBeLessThan(sizes.from);
      expect(sizeOf(join(staged, 'postgres'))).toBe(sizes.to);
      expect(ended).toBe('ready');
      await supervisor.onApplicationShutdown();
    },
    STAGE_MS,
  );
});

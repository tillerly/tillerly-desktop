import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import type { TestProject } from 'vitest/node';
import { PrismaClient } from '../src/generated/prisma/client';
import { apiEnvValueOf } from '../../../scripts/api-env.mjs';
import { answersFileOf, publishedDesktops } from '../../../scripts/published-contracts.mjs';
import { PUBLISHED_FOLDER } from './compatibility/published-folder';
import {
  TEST_DATABASE_PREFIX,
  databaseUrlOf,
  runPrefixOf,
  templateOf,
} from './integration/databases';

declare module 'vitest' {
  export interface ProvidedContext {
    // The PostgreSQL server of the tests: compose.yaml's, whose own database they never open.
    databaseServerUrl: string;
    // What this run's databases begin with (runPrefixOf).
    testDatabasePrefix: string;
  }
}

const API_ROOT = resolve(__dirname, '..');
const REPOSITORY_ROOT = resolve(API_ROOT, '..', '..');
const PRISMA_CLI = resolve(REPOSITORY_ROOT, 'node_modules', 'prisma', 'build', 'index.js');

// A run's databases, its template among them, as the server lists them.
interface TestDatabaseRow {
  datname: string;
  // The template's comment: the process of the run that made it.
  owner: string | null;
}

// DATABASE_URL from the shell, else from apps/api/.env — in a worktree, the main checkout's
// (scripts/api-env.mjs) —, that variable alone: the tests run with their own configuration, never the
// service's TILLERLY_TOKEN_KEY or TILLERLY_PUBLIC_URL.
const serverUrl = (): string => {
  const url = apiEnvValueOf(REPOSITORY_ROOT, 'DATABASE_URL');
  if (!url) {
    throw new Error(
      'The tests need PostgreSQL: set DATABASE_URL in apps/api/.env (README, Development) and run npm run db:up',
    );
  }
  return url;
};

// The server's maintenance database, from which the tests' own are made and dropped.
const maintenanceOf = (url: string): PrismaClient =>
  new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrlOf(url, 'postgres') }) });

const testDatabases = (admin: PrismaClient, prefix: string): Promise<TestDatabaseRow[]> =>
  admin.$queryRawUnsafe<TestDatabaseRow[]>(
    `SELECT datname, shobj_description(oid, 'pg_database') AS owner FROM pg_database
     WHERE starts_with(datname, $1)`,
    prefix,
  );

const drop = async (admin: PrismaClient, databases: readonly string[]): Promise<void> => {
  for (const database of databases) {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
  }
};

const isRunning = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// The run a database belongs to is over when its template is gone (a teardown drops it last), or
// names a process that no longer runs: a run stopped half-way. A template not yet commented is a run
// starting.
const leftovers = (rows: readonly TestDatabaseRow[]): string[] => {
  const owners = new Map(
    rows.filter((row) => row.datname.endsWith('_template')).map((row) => [row.datname, row.owner]),
  );
  const isOver = (database: string): boolean => {
    const run = database.slice(TEST_DATABASE_PREFIX.length).split('_')[0];
    const owner = owners.get(templateOf(runPrefixOf(run)));
    return owner === undefined || (owner !== null && !isRunning(Number(owner)));
  };
  return rows
    .map((row) => row.datname)
    .filter(isOver)
    .toSorted((a, b) => Number(a.endsWith('_template')) - Number(b.endsWith('_template')));
};

// Once per run: the databases of runs that stopped half-way are dropped, never another live run's,
// and this run's template is made and migrated by `prisma migrate deploy`, as `npm run dev` migrates.
// Each spec's database is a copy of it (migratedDatabase).
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const url = serverUrl();
  const admin = maintenanceOf(url);
  const runPrefix = runPrefixOf(randomUUID().replaceAll('-', '').slice(0, 12));
  const template = templateOf(runPrefix);
  await drop(admin, leftovers(await testDatabases(admin, TEST_DATABASE_PREFIX)));
  await admin.$executeRawUnsafe(`CREATE DATABASE "${template}"`);
  await admin.$executeRawUnsafe(`COMMENT ON DATABASE "${template}" IS '${process.pid}'`);
  execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
    cwd: API_ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrlOf(url, template) },
    stdio: 'pipe',
  });
  // Each published Tillerly Desktop's contracts, taken out once for the workers that read them at once.
  publishedDesktops().forEach((tag) => answersFileOf(tag, PUBLISHED_FOLDER));
  project.provide('databaseServerUrl', url);
  project.provide('testDatabasePrefix', runPrefix);
  return async () => {
    const own = (await testDatabases(admin, runPrefix)).map((row) => row.datname);
    await drop(admin, [...own.filter((database) => database !== template), template]);
    await admin.$disconnect();
  };
}

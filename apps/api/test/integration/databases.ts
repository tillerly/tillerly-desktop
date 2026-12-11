import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

// The tests' own databases on the server of compose.yaml (D113): never the development database.
export const TEST_DATABASE_PREFIX = 'atw_test_';

// A run's databases (global-setup.ts) begin with its own prefix, so that two runs at once, of two
// sessions on one working tree, never drop each other's.
export const runPrefixOf = (run: string): string => `${TEST_DATABASE_PREFIX}${run}_`;

// Migrated once per run; each spec's database is a copy of it. Its comment is the run's process.
export const templateOf = (runPrefix: string): string => `${runPrefix}template`;

// The URL of another database of the same server.
export const databaseUrlOf = (serverUrl: string, database: string): string => {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.toString();
};

// Runs one statement on the server's maintenance database: a database made or dropped.
export const onServer = async (serverUrl: string, statement: string): Promise<void> => {
  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrlOf(serverUrl, 'postgres') }),
  });
  try {
    await admin.$executeRawUnsafe(statement);
  } finally {
    await admin.$disconnect();
  }
};

import { Client } from 'pg';
import { apiEnvValueOf } from '../../scripts/api-env.mjs';
import { E2E_DATABASE, ROOT } from './stack.constants';

// The stack's own database on the server of compose.yaml: made again empty at each run, dropped,
// its URL, and a statement a test runs on it — never the development database, and the server's URL
// never printed.
//
// The database server of compose.yaml, from DATABASE_URL in the shell or apps/api/.env — in a worktree,
// the main checkout's (scripts/api-env.mjs) —, that variable alone, never printed: the stack runs with
// its own keys and password, never the service's.
export const serverUrl = (): string => {
  const url = apiEnvValueOf(ROOT, 'DATABASE_URL');
  if (!url) {
    throw new Error('The end-to-end tests need DATABASE_URL in apps/api/.env, and npm run db:up');
  }
  return url;
};

// The same server, another database of it.
export const databaseUrlOf = (url: string, database: string): string => {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
};

const onMaintenance = async (work: (client: Client) => Promise<void>): Promise<void> => {
  const client = new Client({ connectionString: databaseUrlOf(serverUrl(), 'postgres') });
  await client.connect();
  try {
    await work(client);
  } finally {
    await client.end();
  }
};

// The stack's database, empty: the one of the run before dropped first.
export const recreateDatabase = (): Promise<void> =>
  onMaintenance(async (client) => {
    await client.query(`DROP DATABASE IF EXISTS "${E2E_DATABASE}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${E2E_DATABASE}"`);
  });

export const dropDatabase = (): Promise<void> =>
  onMaintenance(async (client) => {
    await client.query(`DROP DATABASE IF EXISTS "${E2E_DATABASE}" WITH (FORCE)`);
  });

export const e2eDatabaseUrl = (): string => databaseUrlOf(serverUrl(), E2E_DATABASE);

// One statement on the stack's database, as a test puts a row the dashboard has no form for (a
// ticket a resolver would have claimed).
export const onE2eDatabase = async <T>(work: (client: Client) => Promise<T>): Promise<T> => {
  const client = new Client({ connectionString: e2eDatabaseUrl() });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
};

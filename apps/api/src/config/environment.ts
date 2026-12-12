import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { DASHBOARD_DEV_PORT, TEST_KEYCHAIN_VARIABLE } from './config.constants';
import type { KeychainFacts } from './config.interface';
import { DEFAULT_PORT } from './local.constants';

// What the API reads of the shell's environment before its configuration: the data directory, the
// port it listens on, Vite's port in development, and the facts that choose its keychain.
//
// Where the API and the Runner of this machine keep their files: the encryption key and the other
// files of the one, the runs and the clones of the other. The database is not among them: it is
// PostgreSQL's, at DATABASE_URL (D113).
export const resolveDataDir = (): string =>
  resolve(process.env.TILLERLY_DATA_DIR ?? join(homedir(), '.tillerly'));

// The port the API listens on (TILLERLY_PORT), which a Runner started with no --url asks.
export const resolvePort = (): number => Number(process.env.TILLERLY_PORT ?? DEFAULT_PORT);

// What chooses the keychain: the end-to-end tests' file TILLERLY_TEST_KEYCHAIN names, and
// whether Electron's binary runs this process — it always runs the installed API.
export const resolveKeychainFacts = (): KeychainFacts => ({
  testKeychain: process.env[TEST_KEYCHAIN_VARIABLE] ?? null,
  electron: process.versions.electron ?? null,
});

// Vite's port in development (TILLERLY_DASHBOARD_PORT), read by vite.config.ts too: the dashboard the
// API accepts writes from. Another than 5173 only for the end-to-end tests' own stack (D131).
export const resolveDashboardDevPort = (): number =>
  Number(process.env.TILLERLY_DASHBOARD_PORT ?? DASHBOARD_DEV_PORT);

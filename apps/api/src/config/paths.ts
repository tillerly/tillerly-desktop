import { existsSync } from 'node:fs';
import { join } from 'node:path';

// The API's environment file (apps/api/.env), which git ignores: it holds TILLERLY_TOKEN_KEY and the
// database's TILLERLY_DATABASE_PASSWORD and DATABASE_URL (D113). prisma.config.ts reads it too, and so this
// file imports nothing of a package: the CLI loads it before any is built.
export const ENV_FILE = join(__dirname, '..', '..', '.env');

// Reads the environment file when there is one: a variable the shell already set wins over it. The
// service and prisma.config.ts call it before anything else; the tests take DATABASE_URL alone from it.
export const loadEnvironmentFile = (): void => {
  if (existsSync(ENV_FILE)) {
    process.loadEnvFile(ENV_FILE);
  }
};

// The database the Prisma CLI migrates: DATABASE_URL, empty without one — `prisma generate` needs no
// database, and a migration then refuses to start.
export const cliDatabaseUrl = (): string => process.env.DATABASE_URL ?? '';

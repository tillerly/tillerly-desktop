import { defineConfig } from 'prisma/config';
import { cliDatabaseUrl, loadEnvironmentFile } from './src/config/paths';

// The CLI reads DATABASE_URL as the service does: from the shell, else apps/api/.env (D113).
loadEnvironmentFile();

// What the Prisma CLI reads: the schema, the migrations' folder and the database's URL, read as
// the service reads it — from the shell, else `apps/api/.env`.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: cliDatabaseUrl(),
  },
});

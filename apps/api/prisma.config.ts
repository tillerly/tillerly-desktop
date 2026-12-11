import { defineConfig } from 'prisma/config';
import { cliDatabaseUrl, loadEnvironmentFile } from './src/config/paths';

// The CLI reads DATABASE_URL as the service does: from the shell, else apps/api/.env (D113).
loadEnvironmentFile();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: cliDatabaseUrl(),
  },
});

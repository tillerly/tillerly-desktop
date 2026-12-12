// Prisma's configuration of the installed API's migrations, copied by stage-api.mjs beside the
// schema and the migrations it names, which the schema engine reads from the disk
// (bundle/api/prisma, unpacked from the archive). migrate deploy runs as development runs it, on
// the database tillerly as the role tillerly, by peer on PostgreSQL's Unix socket — the folder the
// API's service gives in TILLERLY_DATABASE_SOCKET —: no password, no TCP.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const socket = process.env.TILLERLY_DATABASE_SOCKET ?? '';

// The configuration `prisma migrate deploy` reads for the installed API (D184): the staged schema
// and migrations, the database `tillerly` as the role `tillerly` on PostgreSQL's socket.
export default {
  schema: join(here, 'schema.prisma'),
  migrations: { path: join(here, 'migrations') },
  datasource: {
    url: `postgresql://tillerly@localhost/tillerly?host=${encodeURIComponent(socket)}`,
  },
};

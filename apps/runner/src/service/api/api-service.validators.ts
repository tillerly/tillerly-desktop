import { z } from 'zod';
import {
  startFailureKindSchema,
  startFailureSchema,
} from '../../protocol/desktop/bridge/bridge.validators';

// The commands of the application's API's service: the same as the Runner's service, but
// env — the API's service records no variable of a terminal.
export const apiCommandSchema = z.enum([
  'install',
  'uninstall',
  'status',
  'start',
  'stop',
  'restart',
]);

// tillerly-runner api install | uninstall | status [--json] | start | stop | restart.
export const apiArgumentsSchema = z
  .object({
    positionals: z.tuple([z.literal('api'), apiCommandSchema]),
    json: z.boolean().default(false),
  })
  .refine(({ positionals: [, command], json }) => command === 'status' || !json, {
    message: '--json is for api status only',
    path: ['json'],
  });

// tillerly-runner api --service: what the API's service runs, the supervisor of PostgreSQL and the API.
export const apiServiceArgumentsSchema = z.object({
  positionals: z.tuple([z.literal('api')]),
  service: z.literal(true),
});

// The states of the API's start (D184), one after the other
// as API_START_MOVES allows: the folders and the port made ready, the cluster made at the first
// start, the migrations of the bundle checked against those applied, the copy taken before a
// migration failed put back, the cluster copied before a migration, PostgreSQL started on its
// socket, the migrations applied, the API started — ready, or failed.
export const apiStartStateSchema = z.enum([
  'preparing',
  'initializing',
  'checking',
  'restoring',
  'backing_up',
  'postgres_starting',
  'migrating',
  'api_starting',
  'keychain_waiting',
  'ready',
  'failed',
]);

// <the application's folder>/api/start-waiting.json: what a start waits for — the system's keychain,
// locked — and the first line of why, written while it waits and removed when it goes on.
export const startWaitingSchema = z.object({
  for: z.enum(['keychain']),
  firstLine: z.string(),
});

// What failed in a start, one of three: a migration, PostgreSQL, the API.
// <the application's folder>/api/start-failure.json: what failed, the
// first line of why, and the copy kept before the migration — the protocol's, since the dashboard's
// start gate reads it too.
export { startFailureKindSchema, startFailureSchema };

// <the application's folder>/api/endpoint.json: the API's URL on this machine, its port chosen
// at the first start and kept there; and the version of the application whose service started it
// last — none in a file written before the version was added.
export const endpointSchema = z.object({
  url: z.url(),
  version: z.string().nullable().default(null),
});

// <the application's folder>/api/migrations.json: the migrations applied to
// the cluster, written after each migrate deploy that succeeded.
export const appliedMigrationsSchema = z.object({ migrations: z.array(z.string()) });

// What api status --json prints, for the application: the service, the API's URL once chosen, and
// the failed start, if the last one failed.
export const apiServiceReportSchema = z.object({
  installed: z.boolean(),
  enabled: z.boolean(),
  running: z.boolean(),
  logs: z.string(),
  url: z.string().nullable(),
  // The version that started it last: the application restarts a service of another version. An
  // addition: none from a service older than it.
  version: z.string().nullable().default(null),
  failure: startFailureSchema.nullable(),
  // What its start waits for, while it waits; none from a service of before the wait.
  waiting: startWaitingSchema.nullable().default(null),
});

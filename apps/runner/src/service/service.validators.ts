import { z } from 'zod';

// The commands of the Runner's service of the user, those that stop and start it without
// uninstalling it (D157), and the one that changes the variables it records (env).
export const serviceCommandSchema = z.enum([
  'install',
  'uninstall',
  'status',
  'start',
  'stop',
  'restart',
  'env',
]);

// A variable --env names: its name only, its value read from the terminal at install.
export const environmentNameSchema = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, '--env names a variable: letters, digits and _');

// tillerly-runner service install [--env NAME]… | uninstall | status [--json] | start | stop | restart
// | env [--set NAME]… [--unset NAME]…. --env is install's only, --json status's, --set and --unset
// env's.
export const serviceArgumentsSchema = z
  .object({
    positionals: z.tuple([z.literal('service'), serviceCommandSchema]),
    env: z.array(environmentNameSchema).default([]),
    set: z.array(environmentNameSchema).default([]),
    unset: z.array(environmentNameSchema).default([]),
    json: z.boolean().default(false),
  })
  .refine(({ positionals: [, command], env }) => command === 'install' || env.length === 0, {
    message: '--env is for service install only',
    path: ['env'],
  })
  .refine(({ positionals: [, command], json }) => command === 'status' || !json, {
    message: '--json is for service status only',
    path: ['json'],
  })
  .refine(
    ({ positionals: [, command], set, unset }) =>
      command === 'env' || set.length + unset.length === 0,
    { message: '--set and --unset are for service env only', path: ['set'] },
  );

// What service status --json prints (D157, RA-b): the service and its pairing as the Runner app reads
// them — the variables the member chose by their names, never a value; the pairing by its control
// plane and the day it was made, never its token.
export const serviceReportSchema = z.object({
  installed: z.boolean(),
  enabled: z.boolean(),
  running: z.boolean(),
  logs: z.string(),
  dataDir: z.string(),
  variables: z.array(z.string()),
  paired: z.boolean(),
  controlPlane: z.string().nullable(),
  pairedAt: z.iso.datetime().nullable(),
});

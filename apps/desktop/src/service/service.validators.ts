import { z } from 'zod';

// The commands of the Runner's service of the user, those that stop and start it without
// uninstalling it (D157), and the one that changes the variables it records (env).
export const serviceCommandSchema = z.enum(['install', 'start', 'stop', 'restart', 'env']);

// A variable's name the service records: letters, digits and _.
export const environmentNameSchema = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, 'A variable is named with letters, digits and _');

// The Runner's service as the application reads it (D157): the service and its pairing — the variables the member chose by their names, never a value; the pairing by its control
// plane and the day it was made, never its token — and whether one was forgotten in its data folder.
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
  pairingForgotten: z.boolean(),
});

import { z } from 'zod';

// What an agent's sessions were refused, as PostgreSQL groups it (D155): read by
// PrismaRunRefusalRepository with $queryRaw, whose rows have no type until these give them one.

// A tool the harness denied, by its name in the harness's words and the harness that named it: how
// many sessions, the last time, and the last session.
export const deniedToolRowSchema = z.object({
  tool: z.string(),
  harness_key: z.string(),
  runs: z.number().int(),
  last_at: z.date(),
  last_run_id: z.string(),
});

export const deniedToolRowsSchema = z.array(deniedToolRowSchema);

// A host and a port the Runner's proxy refused: how many sessions, the last time, and the last session.
export const refusedHostRowSchema = z.object({
  host: z.string(),
  port: z.number().int(),
  runs: z.number().int(),
  last_at: z.date(),
  last_run_id: z.string(),
});

export const refusedHostRowsSchema = z.array(refusedHostRowSchema);

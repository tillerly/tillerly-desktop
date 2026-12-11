import { z } from 'zod';
import {
  confirmationAskedSchema,
  confirmedLineSchema,
} from '../confirmations/confirmations.validators';

// What the Runner tells its machine on its control socket (D157): the Runner's own contract, read
// by its Runner app, never by the API — not the protocol.

// Where its connection is: trying, its hello answered, the API unreachable, asking to be paired, or
// told it was revoked.
export const runnerConnectionSchema = z.enum([
  'connecting',
  'online',
  'offline',
  'not_paired',
  'revoked',
]);

// A session it runs now, by its run, the keys of its tickets (none for a triage, a plan) and whose work
// it is, its tenant's name (D175: null for a job of an older API, and from an older Runner).
export const runnerSessionStatusSchema = z.object({
  runId: z.string(),
  tickets: z.array(z.string()),
  tenant: z.string().nullable().default(null),
});

// The pairing it asks for: its code and the link that approves it, once its control plane gave them.
export const runnerPairingStatusSchema = z.object({
  code: z.string().nullable(),
  approveUrl: z.string().nullable(),
});

// GET /status, and each event of GET /watch.
export const runnerStatusSchema = z.object({
  connection: runnerConnectionSchema,
  controlPlane: z.string().nullable(),
  name: z.string(),
  version: z.string(),
  pid: z.number().int(),
  sessions: z.array(runnerSessionStatusSchema),
  pairing: runnerPairingStatusSchema.nullable(),
  // The jobs waiting for their machine's confirmation, in the order they asked, and the lines it
  // confirmed (D160); none from a Runner before it.
  asking: z.array(confirmationAskedSchema).default([]),
  confirmed: z.array(confirmedLineSchema).default([]),
});

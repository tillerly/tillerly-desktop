import { z } from 'zod';
import {
  reportedRunSchema,
  runLogLineSchema,
  runnerInitBodySchema,
  runnerResultBodySchema,
} from '../protocol/runs/remote-runner/remote-runner.validators';
import { permissionAskedSchema } from '../protocol/policies/policies.validators';

// A report waiting in the outbox, as the journal keeps it: what the API's bodies take.
const outboxItemSchema = z.object({
  runId: z.string().min(1),
  message: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('accepted') }),
    z.object({ kind: z.literal('log'), line: runLogLineSchema }),
    z.object({ kind: z.literal('init'), event: runnerInitBodySchema }),
    z.object({ kind: z.literal('permission'), asked: permissionAskedSchema }),
    z.object({ kind: z.literal('result'), body: runnerResultBodySchema }),
  ]),
});

// The journal of the Runner (<dataDir>/runner/journal.json): the runs it holds, with their run
// tokens, and the reports the API has not taken yet.
export const runnerJournalSchema = z.object({
  held: z.array(reportedRunSchema),
  items: z.array(outboxItemSchema),
});

// The control plane a Runner pairs with, without a trailing slash.
export const controlPlaneUrlSchema = z
  .url({ protocol: /^https?$/ })
  // One spelling of one control plane: the scheme and the host in lower case, no trailing slash.
  .transform((url) => new URL(url).href.replace(/\/+$/, ''));

// What the Runner keeps of its pairing (<dataDir>/runner/credentials.json, D71).
export const runnerCredentialsSchema = z.object({
  url: controlPlaneUrlSchema,
  token: z.string().min(32),
});

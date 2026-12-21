import { z } from 'zod';
import { SECRET_VARIABLE, SECRET_VARIABLE_RULE } from '../policies/policies.constants';
import { policyCommandSchema } from '../policies/policies.validators';
import { CONFIRMATION_ID_MAX, CONFIRMATION_REASONS } from './control.constants';

// What the Runner tells its application on the machine (D157, D200): the state on its control socket,
// the confirmations of its machine (D160) and the shape of the files the application reads — never
// the API's, which is the very side a confirmation guards against.

// The control plane a Runner pairs with, without a trailing slash.
export const controlPlaneUrlSchema = z
  .url({ protocol: /^https?$/ })
  // One spelling of one control plane: the scheme and the host in lower case, no trailing slash,
  // the slashes read from the first of them (a URL's length has no bound).
  .transform((url) => new URL(url).href.replace(/(?<!\/)\/+$/, ''));

// What the Runner keeps of its pairing (<dataDir>/runner/credentials.json, D71).
export const runnerCredentialsSchema = z.object({
  url: controlPlaneUrlSchema,
  token: z.string().min(32),
});

// A line of a job's Policy the machine confirms: a command run outside the sandbox (no variable), or
// a command secret's command and the variable it fills. Compared by its exact words.
export const confirmationLineSchema = z.object({
  variable: z.string().regex(SECRET_VARIABLE, SECRET_VARIABLE_RULE).nullable(),
  command: policyCommandSchema,
});

// A line confirmed, kept until it is removed or the machine is paired again.
export const confirmedLineSchema = confirmationLineSchema.extend({
  id: z.string().min(1).max(CONFIRMATION_ID_MAX),
  confirmedAt: z.iso.datetime(),
});

// Why a job's lines are asked: its member's Policy, or a Permission request allowed during the session.
export const confirmationReasonSchema = z.enum(CONFIRMATION_REASONS);

// A job waiting for its machine's answer: its run, the keys of its tickets, the lines not confirmed, and
// why they are asked — a Policy's, from a Runner that does not say it.
export const confirmationAskedSchema = z.object({
  id: z.string().min(1).max(CONFIRMATION_ID_MAX),
  runId: z.string().min(1),
  tickets: z.array(z.string()),
  lines: z.array(confirmationLineSchema),
  askedAt: z.iso.datetime(),
  reason: confirmationReasonSchema.default('policy'),
});

// POST /confirmations: the application's answer to the job it asked for, every line at once.
export const confirmationAnswerSchema = z.object({
  id: z.string().min(1).max(CONFIRMATION_ID_MAX),
  confirmed: z.boolean(),
});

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

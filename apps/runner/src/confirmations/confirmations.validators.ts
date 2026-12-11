import { z } from 'zod';
import { SECRET_VARIABLE } from '../protocol/policies/policies.constants';
import { policyCommandSchema } from '../protocol/policies/policies.validators';
import { CONFIRMATION_ID_MAX } from './confirmations.constants';

// What this machine lets its member's Policy run outside the sandbox (D160): the Runner's own
// contract, read by its Runner app on the control socket and kept in its data folder — never the
// API's, which is the very side a confirmation guards against.

// A line of a job's Policy the machine confirms: a command run outside the sandbox (no variable), or
// a command secret's command and the variable it fills. Compared by its exact words.
export const confirmationLineSchema = z.object({
  variable: z.string().regex(SECRET_VARIABLE).nullable(),
  command: policyCommandSchema,
});

// A line confirmed, kept until it is removed or the machine is paired again.
export const confirmedLineSchema = confirmationLineSchema.extend({
  id: z.string().min(1).max(CONFIRMATION_ID_MAX),
  confirmedAt: z.iso.datetime(),
});

// <dataDir>/runner/confirmations.json: the lines confirmed under one pairing, which it names by a
// fingerprint of its credentials — a pairing made again finds none.
export const confirmationsFileSchema = z.object({
  pairing: z.string().min(1),
  confirmed: z.array(confirmedLineSchema),
});

// A job waiting for its machine's answer: its run, the keys of its tickets, the lines not confirmed.
export const confirmationAskedSchema = z.object({
  id: z.string().min(1).max(CONFIRMATION_ID_MAX),
  runId: z.string().min(1),
  tickets: z.array(z.string()),
  lines: z.array(confirmationLineSchema),
  askedAt: z.iso.datetime(),
});

// tillerly-runner policy confirm [--secret NAME] '<command>': a line confirmed from a terminal, on a
// machine with no Runner app.
export const policyArgumentsSchema = z.object({
  positionals: z.tuple([z.literal('policy'), z.literal('confirm'), policyCommandSchema]),
  secret: z.string().regex(SECRET_VARIABLE).nullable(),
});

// POST /confirmations: the Runner app's answer to the job it asked for, every line at once.
export const confirmationAnswerSchema = z.object({
  id: z.string().min(1).max(CONFIRMATION_ID_MAX),
  confirmed: z.boolean(),
});

// What Node throws when an exclusive create finds the file there (MachineKeyService): the key made
// already, by this machine.
export const fileThereErrorSchema = z.object({ code: z.literal('EEXIST') });

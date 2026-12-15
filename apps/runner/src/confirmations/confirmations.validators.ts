import { z } from 'zod';
import { SECRET_VARIABLE } from '../protocol/policies/policies.constants';
import { policyCommandSchema } from '../protocol/policies/policies.validators';
import { confirmedLineSchema } from '../protocol/control/control.validators';

// What this machine lets its member's Policy run outside the sandbox (D160), as the Runner keeps it:
// the lines, the jobs asked and the answers its application gives are the protocol's (control/, D200).

// <dataDir>/runner/confirmations.json: the lines confirmed under one pairing, which it names by a
// fingerprint of its credentials — a pairing made again finds none.
export const confirmationsFileSchema = z.object({
  pairing: z.string().min(1),
  confirmed: z.array(confirmedLineSchema),
});

// tillerly-runner policy confirm [--secret NAME] '<command>': a line confirmed from a terminal, on a
// machine with no Runner app.
export const policyArgumentsSchema = z.object({
  positionals: z.tuple([z.literal('policy'), z.literal('confirm'), policyCommandSchema]),
  secret: z.string().regex(SECRET_VARIABLE).nullable(),
});

// What Node throws when an exclusive create finds the file there (MachineKeyService): the key made
// already, by this machine.
export const fileThereErrorSchema = z.object({ code: z.literal('EEXIST') });

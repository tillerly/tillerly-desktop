import { z } from 'zod';
import { RUNNER_NAME_MAX } from './runners.constants';

// The secrets a Runner sends or is given: base64url of SECRET_BYTES (apps/api), never shorter.
const runnerSecretSchema = z.string().min(32).max(128);

// POST /api/runner/pairings: a Runner asks to be paired, with its machine's name.
export const requestPairingBodySchema = z.object({
  name: z.string().trim().min(1).max(RUNNER_NAME_MAX),
});

// What it is given: the code to print, the secret it asks with, the dashboard's link that pairs it.
export const pairingRequestAnswerSchema = z.object({
  code: z.string().min(1),
  secret: runnerSecretSchema,
  approveUrl: z.url(),
});

// POST /api/runner/pairings/claim: whether its member approved it yet.
export const claimPairingBodySchema = z.object({ secret: runnerSecretSchema });

// Not yet; or approved, with its token, given once, and whose Runner it now is: its person (D175)
// — `personName`, absent from an API before it, read as `memberName`, the same name (D137).
export const pairingClaimAnswerSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  z.object({
    status: z.literal('paired'),
    token: runnerSecretSchema,
    memberName: z.string(),
    personName: z.string().optional(),
  }),
]);

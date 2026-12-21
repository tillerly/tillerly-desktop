import { z } from 'zod';
import { healthStatusSchema } from '../common/common.validators';
import {
  CREDENTIAL_SECRET_MAX_CHARS,
  CREDENTIAL_USERNAME_MAX_CHARS,
} from './credentials.constants';

// The decrypted value of a credential: a token, or Datadog's pair of keys.
export const credentialSecretSchema = z.object({
  token: z.string().optional(),
  apiKey: z.string().optional(),
  applicationKey: z.string().optional(),
});

// The username of a Basic credential, the only scheme that keeps one: the account's email, read as a
// person's is (userEmailSchema) and as a browser's email field reads one (HTML5), kept as typed.
const credentialUsernameSchema = z
  .string()
  .trim()
  .max(CREDENTIAL_USERNAME_MAX_CHARS)
  .regex(z.regexes.html5Email, "the account's email, such as ada@acme.example");

// A secret as it is typed: a token, an API key or an application key.
const credentialSecretInputSchema = z.string().trim().max(CREDENTIAL_SECRET_MAX_CHARS);

export const credentialInputBodySchema = z.object({
  label: z.string().trim().min(1).max(100),
  username: credentialUsernameSchema.optional(),
  token: credentialSecretInputSchema.optional(),
  apiKey: credentialSecretInputSchema.optional(),
  applicationKey: credentialSecretInputSchema.optional(),
  expiresAt: z.iso.date().nullable().optional(),
});

export const credentialUpdateBodySchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  username: credentialUsernameSchema.optional(),
  expiresAt: z.iso.date().nullable().optional(),
});

export const expiryStateSchema = z.enum(['none', 'ok', 'expiring', 'expired']);

export const credentialExpirySchema = z.object({
  state: expiryStateSchema,
  daysLeft: z.number().nullable(),
});

// What the dashboard sees of a credential: never the secret, only its last four characters.
export const credentialSummarySchema = z.object({
  id: z.string(),
  label: z.string(),
  username: z.string().nullable(),
  hint: z.string(),
  expiresAt: z.string().nullable(),
  expiry: credentialExpirySchema,
  status: healthStatusSchema,
  statusMessage: z.string().nullable(),
  validatedAt: z.string().nullable(),
  updatedAt: z.string(),
});

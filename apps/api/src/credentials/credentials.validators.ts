import { z } from 'zod';
import { healthStatusSchema } from '../common/common.validators';

// The decrypted value of a credential: a token, or Datadog's pair of keys.
export const credentialSecretSchema = z.object({
  token: z.string().optional(),
  apiKey: z.string().optional(),
  applicationKey: z.string().optional(),
});

export const credentialInputBodySchema = z.object({
  label: z.string().trim().min(1).max(100),
  username: z.string().trim().max(200).optional(),
  token: z.string().trim().optional(),
  apiKey: z.string().trim().optional(),
  applicationKey: z.string().trim().optional(),
  expiresAt: z.iso.date().nullable().optional(),
});

export const credentialUpdateBodySchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  username: z.string().trim().max(200).optional(),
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

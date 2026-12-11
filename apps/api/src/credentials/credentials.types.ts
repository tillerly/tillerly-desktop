import type { z } from 'zod';
import type {
  credentialInputBodySchema,
  credentialSecretSchema,
  credentialUpdateBodySchema,
  credentialSummarySchema,
  credentialExpirySchema,
  expiryStateSchema,
} from './credentials.validators';

export type CredentialSecret = z.infer<typeof credentialSecretSchema>;

export type CredentialInputBody = z.infer<typeof credentialInputBodySchema>;

export type CredentialUpdateBody = z.infer<typeof credentialUpdateBodySchema>;

export type CredentialSummary = z.infer<typeof credentialSummarySchema>;

export type CredentialExpiry = z.infer<typeof credentialExpirySchema>;

export type ExpiryState = z.infer<typeof expiryStateSchema>;

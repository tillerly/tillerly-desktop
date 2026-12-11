import type { z } from 'zod';
import type {
  lookupPasswordLinkBodySchema,
  usePasswordLinkBodySchema,
  passwordLinkOfferViewSchema,
  passwordLinkViewSchema,
} from './password-links.validators';

export type LookupPasswordLinkBody = z.infer<typeof lookupPasswordLinkBodySchema>;

export type UsePasswordLinkBody = z.infer<typeof usePasswordLinkBodySchema>;

export type PasswordLinkOfferView = z.infer<typeof passwordLinkOfferViewSchema>;

export type PasswordLinkView = z.infer<typeof passwordLinkViewSchema>;

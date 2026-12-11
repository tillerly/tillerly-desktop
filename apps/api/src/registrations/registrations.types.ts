import type { z } from 'zod';
import type {
  registrationBodySchema,
  verifiedRegistrationViewSchema,
  verifyRegistrationBodySchema,
} from './registrations.validators';

export type RegistrationBody = z.infer<typeof registrationBodySchema>;

export type VerifyRegistrationBody = z.infer<typeof verifyRegistrationBodySchema>;

export type VerifiedRegistrationView = z.infer<typeof verifiedRegistrationViewSchema>;

// Whether the email of a registration already has an account: what it is sent.
export type RegistrationWay = 'withoutAccount' | 'withAccount';

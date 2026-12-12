import { z } from 'zod';
import { oneTimeCodeSchema } from '../one-time-codes/one-time-codes.validators';
import { passwordSchema, userEmailSchema, userNameSchema } from '../users/users.validators';

// A person registers (D174): their email, their name, a password (D115's rules).
export const registrationBodySchema = z.object({
  email: userEmailSchema,
  name: userNameSchema,
  password: passwordSchema,
});

// The code of their email, and the password they registered with: a registration made
// again by someone else, with another password, is never verified by the person's code.
export const verifyRegistrationBodySchema = z.object({
  email: userEmailSchema,
  code: oneTimeCodeSchema,
  password: passwordSchema,
});

// A registration verified: the person's own tenant, which their pages open on; the sign-in in
// its cookie.
export const verifiedRegistrationViewSchema = z.object({ tenantId: z.string() });

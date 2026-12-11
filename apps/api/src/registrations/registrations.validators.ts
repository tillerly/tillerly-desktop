import { z } from 'zod';
import { ONE_TIME_CODE_DIGITS } from '../common/common.constants';
import { passwordSchema, userEmailSchema, userNameSchema } from '../users/users.validators';

// A code of six digits, as a person types it.
export const oneTimeCodeSchema = z.string().regex(new RegExp(`^\\d{${ONE_TIME_CODE_DIGITS}}$`));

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

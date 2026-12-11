import { z } from 'zod';
import { oneTimeCodeSchema } from '../registrations/registrations.validators';
import { passwordSchema, userEmailSchema } from '../users/users.validators';

// A person forgot their password: the email a code is sent to.
export const passwordResetBodySchema = z.object({ email: userEmailSchema });

// The code of the email, and the new password.
export const usePasswordResetBodySchema = z.object({
  email: userEmailSchema,
  code: oneTimeCodeSchema,
  password: passwordSchema,
});

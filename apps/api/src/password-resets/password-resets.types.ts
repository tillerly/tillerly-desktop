import type { z } from 'zod';
import type {
  passwordResetBodySchema,
  usePasswordResetBodySchema,
} from './password-resets.validators';

export type PasswordResetBody = z.infer<typeof passwordResetBodySchema>;

export type UsePasswordResetBody = z.infer<typeof usePasswordResetBodySchema>;

import type { z } from 'zod';
import type {
  passwordResetBodySchema,
  usePasswordResetBodySchema,
} from './password-resets.validators';

export type PasswordResetBody = z.infer<typeof passwordResetBodySchema>;

export type UsePasswordResetBody = z.infer<typeof usePasswordResetBodySchema>;

// Whether the email of a reset is a person's — not a super admin's, who keeps the platform's link: what
// it is sent.
export type PasswordResetWay = 'person' | 'noPerson';

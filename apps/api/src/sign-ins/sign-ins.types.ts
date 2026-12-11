import type { z } from 'zod';
import type {
  changePasswordBodySchema,
  signInBodySchema,
  signInClientHeadersSchema,
  signInKindSchema,
} from './sign-ins.validators';

export type SignInBody = z.infer<typeof signInBodySchema>;

export type ChangePasswordBody = z.infer<typeof changePasswordBodySchema>;

export type SignInKind = z.infer<typeof signInKindSchema>;

// Who begins a sign-in, as the headers of its request say: a browser, or Tillerly Desktop on a
// named machine.
export type SignInClient = z.output<typeof signInClientHeadersSchema>;

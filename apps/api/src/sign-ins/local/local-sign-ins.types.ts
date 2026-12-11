import type { z } from 'zod';
import type { localSignInBodySchema } from './local-sign-ins.validators';

export type LocalSignInBody = z.infer<typeof localSignInBodySchema>;

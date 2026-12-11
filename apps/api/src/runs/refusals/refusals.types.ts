import type { z } from 'zod';
import type { deniedToolRowSchema, refusedHostRowSchema } from './refusals.validators';

export type DeniedToolRow = z.infer<typeof deniedToolRowSchema>;

export type RefusedHostRow = z.infer<typeof refusedHostRowSchema>;

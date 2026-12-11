import type { z } from 'zod';
import type { buildStateSchema } from './ci.validators';

export type BuildState = z.infer<typeof buildStateSchema>;

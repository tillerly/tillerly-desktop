import type { z } from 'zod';
import type { updateRequiredAnswerSchema } from './desktop.validators';

// The 426 a Tillerly Desktop under the minimum is answered.
export type UpdateRequiredAnswer = z.infer<typeof updateRequiredAnswerSchema>;

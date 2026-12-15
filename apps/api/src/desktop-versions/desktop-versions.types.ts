import type { z } from 'zod';
import type { updateRequiredAnswerSchema } from './desktop-versions.validators';

// The 426 a Tillerly Desktop under the minimum is answered (D173).
export type UpdateRequiredAnswer = z.infer<typeof updateRequiredAnswerSchema>;

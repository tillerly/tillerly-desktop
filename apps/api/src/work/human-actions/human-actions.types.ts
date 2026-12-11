import type { z } from 'zod';
import type { humanActionsQuerySchema, humanActionViewSchema } from './human-actions.validators';

export type HumanActionsQuery = z.infer<typeof humanActionsQuerySchema>;

export type HumanActionView = z.infer<typeof humanActionViewSchema>;

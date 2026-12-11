import type { z } from 'zod';
import type {
  createPromptBlockBodySchema,
  duplicatePromptBlockBodySchema,
  promptBlockOriginSchema,
  promptBlocksQuerySchema,
  updatePromptBlockBodySchema,
  promptBlockViewSchema,
} from './prompt-blocks.validators';

export type PromptBlockOrigin = z.infer<typeof promptBlockOriginSchema>;
export type PromptBlocksQuery = z.infer<typeof promptBlocksQuerySchema>;
export type CreatePromptBlockBody = z.infer<typeof createPromptBlockBodySchema>;
export type UpdatePromptBlockBody = z.infer<typeof updatePromptBlockBodySchema>;
export type DuplicatePromptBlockBody = z.infer<typeof duplicatePromptBlockBodySchema>;

export type PromptBlockView = z.infer<typeof promptBlockViewSchema>;

import type { z } from 'zod';
import type {
  builtinPromptBlockViewSchema,
  createBuiltinBlockBodySchema,
  updateBuiltinBlockBodySchema,
} from './platform-prompt-blocks.validators';

export type CreateBuiltinBlockBody = z.infer<typeof createBuiltinBlockBodySchema>;
export type UpdateBuiltinBlockBody = z.infer<typeof updateBuiltinBlockBodySchema>;

export type BuiltinPromptBlockView = z.infer<typeof builtinPromptBlockViewSchema>;

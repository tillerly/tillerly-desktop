import { z } from 'zod';
import { actorTypeSchema } from '../../actors/actors.validators';
import { CUSTOM_PROMPT_MAX_LENGTH } from '../custom-prompts.constants';
import {
  PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH,
  PROMPT_BLOCK_NAME_MAX_LENGTH,
  PROMPT_BLOCK_QUERY_MAX_LENGTH,
} from './prompt-blocks.constants';

// Where a block of the library comes from: the platform's built-in ones, or the member's own.
export const promptBlockOriginSchema = z.enum(['builtin', 'custom']);

// The actors a block is for: at least one, each once.
export const blockActorsSchema = z
  .array(actorTypeSchema)
  .min(1)
  .transform((actors) => Array.from(new Set(actors)));

// The actors column of a block's row, as the mapper reads it into the module's enum.
export const blockActorsColumnSchema = z.array(actorTypeSchema);

// A block's name: never empty once trimmed.
export const blockNameSchema = z.string().trim().min(1).max(PROMPT_BLOCK_NAME_MAX_LENGTH);

// A block's description: never empty once trimmed.
export const blockDescriptionSchema = z
  .string()
  .trim()
  .min(1)
  .max(PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH);

// A block's text, as plain Markdown, never trimmed: something more than blanks.
export const blockTextSchema = z
  .string()
  .max(CUSTOM_PROMPT_MAX_LENGTH)
  .refine((text) => text.trim().length > 0, { message: 'A block has a text.' });

// The :id of /api/prompt-blocks/:id: a custom block's, or a built-in one's for a duplicate.
export const promptBlockIdParamSchema = z.string().min(1).max(100);

// GET /api/prompt-blocks?actor=&q=: the blocks for an actor, every one without; `q` searches their
// names and descriptions, whatever the case.
export const promptBlocksQuerySchema = z.object({
  actor: actorTypeSchema.optional(),
  q: z.string().trim().max(PROMPT_BLOCK_QUERY_MAX_LENGTH).default(''),
});

// POST /api/prompt-blocks: a custom block of the member's.
export const createPromptBlockBodySchema = z.object({
  name: blockNameSchema,
  description: blockDescriptionSchema.optional(),
  actors: blockActorsSchema,
  text: blockTextSchema,
});

// PATCH /api/prompt-blocks/:id: a custom block's fields, each left as it is when absent; a description
// cleared with null.
export const updatePromptBlockBodySchema = z.object({
  name: blockNameSchema.optional(),
  description: blockDescriptionSchema.nullable().optional(),
  actors: blockActorsSchema.optional(),
  text: blockTextSchema.optional(),
});

// POST /api/prompt-blocks/:id/duplicate: the block copied is a built-in one or one of the member's.
export const duplicatePromptBlockBodySchema = z.object({ origin: promptBlockOriginSchema });

// A block of the library as a member reads it (GET /api/prompt-blocks): a built-in one, or one of
// theirs. Inserted into a prompt, its text is copied as it is.
export const promptBlockViewSchema = z.object({
  id: z.string(),
  origin: promptBlockOriginSchema,
  name: z.string(),
  description: z.string().nullable(),
  actors: z.array(actorTypeSchema),
  text: z.string(),
});

// The list GET /api/prompt-blocks answers.
export const promptBlockViewsSchema = z.array(promptBlockViewSchema);

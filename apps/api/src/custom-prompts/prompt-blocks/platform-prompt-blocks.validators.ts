import { z } from 'zod';
import { actorTypeSchema } from '../../actors/actors.validators';
import {
  BUILTIN_BLOCK_ID_MAX_LENGTH,
  BUILTIN_BLOCK_ID_PATTERN,
} from './platform-prompt-blocks.constants';
import {
  blockActorsSchema,
  blockDescriptionSchema,
  blockNameSchema,
  blockTextSchema,
} from './prompt-blocks.validators';

// The built-in blocks as the platform manages them, the control panel's alone: never published
// with the dashboard's contracts.

// A built-in block's id, chosen at creation and never changed: `testing`, `role-and-objective`.
export const builtinBlockIdSchema = z
  .string()
  .max(BUILTIN_BLOCK_ID_MAX_LENGTH)
  .regex(BUILTIN_BLOCK_ID_PATTERN, 'lowercase letters and digits, words joined by dashes');

// A built-in block's place in the library: 0, 1, 2…
export const blockPositionSchema = z.number().int().min(0);

// POST /api/platform/prompt-blocks: a built-in block, last in the library unless a position is given.
export const createBuiltinBlockBodySchema = z.object({
  id: builtinBlockIdSchema,
  name: blockNameSchema,
  description: blockDescriptionSchema,
  actors: blockActorsSchema,
  text: blockTextSchema,
  position: blockPositionSchema.optional(),
});

// PATCH /api/platform/prompt-blocks/:id: a built-in block's fields, each left as it is when absent.
// Its id never changes.
export const updateBuiltinBlockBodySchema = z.object({
  name: blockNameSchema.optional(),
  description: blockDescriptionSchema.optional(),
  actors: blockActorsSchema.optional(),
  text: blockTextSchema.optional(),
  position: blockPositionSchema.optional(),
});

// A built-in block as the super admin manages it (/api/platform/prompt-blocks).
export const builtinPromptBlockViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  actors: z.array(actorTypeSchema),
  text: z.string(),
  position: z.number(),
  updatedAt: z.string(),
});

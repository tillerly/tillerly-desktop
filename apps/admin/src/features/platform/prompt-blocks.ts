import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  BuiltinPromptBlockView,
  CreateBuiltinBlockBody,
  UpdateBuiltinBlockBody,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import {
  blockDescriptionSchema,
  blockNameSchema,
  blockTextSchema,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.validators';
import {
  builtinBlockIdSchema,
  createBuiltinBlockBodySchema,
  updateBuiltinBlockBodySchema,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/platform-prompt-blocks.validators';
import { actorNameOf, PROMPT_ACTORS } from '@/features/prompt-text';
import { unitList } from '@tillerly/ui/lib/format/format';
import { maxLengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { i18n } from '@/lib/i18n/i18n';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// The built-in blocks of the Prompt Studio's library, as the control panel manages them
// (07-PROMPTS.md §3): their order and its moves, the line of their actors, what New block and
// Edit send.
//
// The actors a block is for, in the API's order: "Every actor" when it is for the four, else their
// names, "Triage, Planner".
export const actorsLineOf = (actors: readonly ActorType[]): string =>
  actors.length === PROMPT_ACTORS.length
    ? i18n.t('platform:promptBlocks.everyActor')
    : unitList(PROMPT_ACTORS.filter((actor) => actors.includes(actor)).map(actorNameOf));

// The actors checked once one is ticked or unticked, in the API's order.
export const toggledActorsOf = (chosen: readonly ActorType[], actor: ActorType): ActorType[] =>
  PROMPT_ACTORS.filter((each) => (each === actor) !== chosen.includes(each));

// A block moved one place up or down the list: the two positions swapped, a PATCH each (the API
// changes one block at a time). Blocks of one position are ordered by id, and swapping equal
// positions changes nothing: the API never makes two equal, and New block puts a block last.
export interface BlockWrite {
  id: string;
  body: UpdateBuiltinBlockBody;
}

export interface BlockMove {
  moved: BlockWrite;
  neighbour: BlockWrite;
}

export type BlockDirection = 'up' | 'down';

const STEP: Record<BlockDirection, number> = { up: -1, down: 1 };

const isIn = (blocks: readonly BuiltinPromptBlockView[], index: number): boolean =>
  index >= 0 && index < blocks.length;

// The move of the block at `index`; none at the edge of the list, where its button is disabled.
export const moveOf = (
  blocks: readonly BuiltinPromptBlockView[],
  index: number,
  direction: BlockDirection,
): BlockMove | null => {
  const target = index + STEP[direction];
  if (!isIn(blocks, index) || !isIn(blocks, target)) {
    return null;
  }
  const moved = blocks[index];
  const neighbour = blocks[target];
  return {
    moved: { id: moved.id, body: { position: neighbour.position } },
    neighbour: { id: neighbour.id, body: { position: moved.position } },
  };
};

// What the form of a block holds: its fields as typed, and its text as the editor has it.
export interface BlockValues {
  name: string;
  description: string;
  actors: readonly ActorType[];
  text: string;
}

// A new block starts empty, for no actor: the super admin chooses them.
export const NO_BLOCK: BlockValues = { name: '', description: '', actors: [], text: '' };

export const valuesOf = (block: BuiltinPromptBlockView): BlockValues => ({
  name: block.name,
  description: block.description,
  actors: block.actors,
  text: block.text,
});

// What New block sends: its id, chosen once, and its fields, accepted by the contract's schema first.
// It goes last in the library: no position.
export const parseNewBlock = (
  id: string,
  values: BlockValues,
): FormResult<CreateBuiltinBlockBody> =>
  parseWith(createBuiltinBlockBodySchema, {
    id,
    name: values.name,
    description: values.description,
    actors: values.actors,
    text: values.text,
  });

// What Edit sends: every field, never the id nor the position.
export const parseBlockChange = (values: BlockValues): FormResult<UpdateBuiltinBlockBody> =>
  parseWith(updateBuiltinBlockBodySchema, {
    name: values.name,
    description: values.description,
    actors: values.actors,
    text: values.text,
  });

export type BlockField = 'id' | keyof BlockValues;

// What each field needs, beside it, with the contract's bounds.
export const BLOCK_ISSUES: Record<BlockField, FieldIssue> = {
  id: { key: 'platform:invalid.blockId', values: maxLengthOf(builtinBlockIdSchema) },
  name: { key: 'platform:invalid.blockName', values: maxLengthOf(blockNameSchema) },
  description: {
    key: 'platform:invalid.blockDescription',
    values: maxLengthOf(blockDescriptionSchema),
  },
  actors: { key: 'platform:invalid.blockActors' },
  text: { key: 'platform:invalid.blockText', values: maxLengthOf(blockTextSchema) },
};

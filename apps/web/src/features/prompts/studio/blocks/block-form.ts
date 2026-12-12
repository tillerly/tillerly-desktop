import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import {
  PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH,
  PROMPT_BLOCK_NAME_MAX_LENGTH,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.constants';
import type {
  CreatePromptBlockBody,
  UpdatePromptBlockBody,
  PromptBlockView,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { createPromptBlockBodySchema } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.validators';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { i18n } from '@/lib/i18n/i18n';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import { PROMPT_ACTORS } from '../../library';

// New block and Edit (07-PROMPTS.md, The Block Library): a name, a description, the actors it is for
// and its text, checked by the blocks' contract before anything is sent.
//
// What the dialog is open on: a new block, or one of the member's.
export type BlockEditing = { kind: 'new' } | { kind: 'edit'; block: PromptBlockView };

export const NEW_BLOCK: BlockEditing = { kind: 'new' };

// The inputs, named after the fields of the body they fill.
export const BLOCK_FIELDS = {
  name: 'name',
  description: 'description',
  actors: 'actors',
  text: 'text',
} as const;

export type BlockField = (typeof BLOCK_FIELDS)[keyof typeof BLOCK_FIELDS];

export interface BlockFormValues {
  name: string;
  description: string;
  actors: ReadonlySet<ActorType>;
  text: string;
}

// A new block starts for the prompt's actor; an edited one with its own fields.
export const blockFormValuesOf = (editing: BlockEditing, actor: ActorType): BlockFormValues => {
  if (editing.kind === 'new') {
    return { name: '', description: '', actors: new Set([actor]), text: '' };
  }
  const { block } = editing;
  return {
    name: block.name,
    description: block.description ?? '',
    actors: new Set(block.actors),
    text: block.text,
  };
};

// An actor checked or unchecked.
export const withActor = (
  actors: ReadonlySet<ActorType>,
  actor: ActorType,
  chosen: boolean,
): ReadonlySet<ActorType> => {
  const next = new Set(actors);
  if (chosen) {
    next.add(actor);
  } else {
    next.delete(actor);
  }
  return next;
};

// A description left empty is none: the contract refuses an empty one.
const descriptionOf = (description: string): string | undefined =>
  description.trim() === '' ? undefined : description;

// The body, whole — a change sends every field too —, the actors in the API's order.
export const parseBlock = (values: BlockFormValues): FormResult<CreatePromptBlockBody> =>
  parseWith(createPromptBlockBodySchema, {
    name: values.name,
    description: descriptionOf(values.description),
    actors: PROMPT_ACTORS.filter((actor) => values.actors.has(actor)),
    text: values.text,
  });

// An edited block's change: its description cleared with null when left empty.
export const blockChangeOf = (body: CreatePromptBlockBody): UpdatePromptBlockBody => ({
  name: body.name,
  description: body.description ?? null,
  actors: body.actors,
  text: body.text,
});

// What a refused field needs, the contract's bounds named.
export const BLOCK_ISSUES = {
  [BLOCK_FIELDS.name]: {
    key: 'prompts:studio.blockLibrary.dialog.invalidName',
    values: { max: PROMPT_BLOCK_NAME_MAX_LENGTH },
  },
  [BLOCK_FIELDS.description]: {
    key: 'prompts:studio.blockLibrary.dialog.invalidDescription',
    values: { max: PROMPT_BLOCK_DESCRIPTION_MAX_LENGTH },
  },
  [BLOCK_FIELDS.actors]: { key: 'prompts:studio.blockLibrary.dialog.invalidActors' },
  [BLOCK_FIELDS.text]: { key: 'prompts:studio.blockLibrary.dialog.invalidText' },
} satisfies FieldIssues;

// The dialog's title and its button, by what it is open on.
export const dialogTitleOf = (editing: BlockEditing): string =>
  editing.kind === 'new'
    ? i18n.t('prompts:studio.blockLibrary.dialog.newTitle')
    : i18n.t('prompts:studio.blockLibrary.dialog.editTitle', { name: editing.block.name });

export const dialogConfirmOf = (editing: BlockEditing): string =>
  editing.kind === 'new'
    ? i18n.t('prompts:studio.blockLibrary.dialog.create')
    : i18n.t('prompts:studio.blockLibrary.dialog.save');

import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PromptBlockOrigin,
  PromptBlockView,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { oneOf, optionOf } from '@tillerly/ui/lib/form/form';
import { i18n } from '@/lib/i18n/i18n';
import type { SaveStateKind } from '@tillerly/ui/molecules/save-states';
import type { SegmentedOption } from '@tillerly/ui/molecules/Segmented';
import type { ChosenSection, InsertPlace } from '@tillerly/ui/organisms/block-insertion';
import { actorNameOf, PROMPT_ACTORS, type PromptsKey } from '../../library';
import type { StudioView } from '../history/history';
import type { StudioMode } from '../studio';

// The Block Library, the Studio's side panel when Add blocks opened it (D170, 07-PROMPTS.md, The
// Block Library): the blocks, searched and filtered, grouped by origin, and inserted into the draft
// as plain Markdown — a copy, with no marker, which the draft's autosave then saves as any edit.
//
// Which blocks the panel shows: every one, the built-in ones, or the member's own.
export const ORIGIN_FILTERS = ['all', 'builtin', 'custom'] as const;
export type OriginFilter = (typeof ORIGIN_FILTERS)[number];

const ORIGIN_WORD: Record<OriginFilter, PromptsKey> = {
  all: 'studio.blockLibrary.origins.all',
  builtin: 'studio.blockLibrary.origins.builtin',
  custom: 'studio.blockLibrary.origins.custom',
};

export const originOptionsOf = (): SegmentedOption[] =>
  ORIGIN_FILTERS.map((origin) => ({
    value: origin,
    label: i18n.t(`prompts:${ORIGIN_WORD[origin]}`),
  }));

// The filter a Segmented names; the current one when it is pressed again ('').
export const originFilterOf = (value: string, current: OriginFilter): OriginFilter =>
  optionOf(ORIGIN_FILTERS, value, current);

// The actor the blocks are for (the API's `actor`): the prompt's by default; '' for every actor's.
export const EVERY_ACTOR = '';

export const actorFilterOf = (value: string): ActorType | null => oneOf(PROMPT_ACTORS, value);

export const actorFilterValueOf = (actor: ActorType | null): string => actor ?? EVERY_ACTOR;

// The groups of the panel (07-PROMPTS.md): the built-in blocks for every actor, the other built-in
// ones, the member's own.
export type BlockGroupKind = 'everyActor' | 'someActors' | 'custom';

export interface BlockGroup {
  kind: BlockGroupKind;
  title: string;
  blocks: PromptBlockView[];
}

const isForEveryActor = (block: PromptBlockView): boolean =>
  PROMPT_ACTORS.every((actor) => block.actors.includes(actor));

const BUILTIN_GROUP: Record<'every' | 'some', BlockGroupKind> = {
  every: 'everyActor',
  some: 'someActors',
};

const groupOf = (block: PromptBlockView): BlockGroupKind => {
  if (block.origin === 'custom') {
    return 'custom';
  }
  return BUILTIN_GROUP[isForEveryActor(block) ? 'every' : 'some'];
};

// The groups each filter shows, in order. With one actor's blocks on screen its own come first
// (D170): they are the ones a prompt of that actor most likely wants. With every actor's, the
// blocks for every actor do.
type GroupsShown = Record<OriginFilter, readonly BlockGroupKind[]>;

const GROUPS_OF_AN_ACTOR: GroupsShown = {
  all: ['someActors', 'everyActor', 'custom'],
  builtin: ['someActors', 'everyActor'],
  custom: ['custom'],
};

const GROUPS_OF_EVERY_ACTOR: GroupsShown = {
  all: ['everyActor', 'someActors', 'custom'],
  builtin: ['everyActor', 'someActors'],
  custom: ['custom'],
};

const groupsShownOf = (actor: ActorType | null): GroupsShown =>
  actor === null ? GROUPS_OF_EVERY_ACTOR : GROUPS_OF_AN_ACTOR;

// The other built-in blocks are the actor's when the panel shows one actor's.
const someActorsTitleOf = (actor: ActorType | null): string =>
  actor === null
    ? i18n.t('prompts:studio.blockLibrary.groups.someActors')
    : i18n.t('prompts:studio.blockLibrary.groups.actor', { actor: actorNameOf(actor) });

const GROUP_TITLE: Record<BlockGroupKind, (actor: ActorType | null) => string> = {
  everyActor: () => i18n.t('prompts:studio.blockLibrary.groups.everyActor'),
  someActors: someActorsTitleOf,
  custom: () => i18n.t('prompts:studio.blockLibrary.groups.custom'),
};

// The groups the filter shows, each with its blocks in the API's order — the built-in blocks by
// position, the member's by name —, an empty one left out.
export const blockGroupsOf = (
  blocks: readonly PromptBlockView[],
  actor: ActorType | null,
  filter: OriginFilter,
): BlockGroup[] =>
  groupsShownOf(actor)
    [filter].map((kind) => ({
      kind,
      title: GROUP_TITLE[kind](actor),
      blocks: blocks.filter((block) => groupOf(block) === kind),
    }))
    .filter((group) => group.blocks.length > 0);

// What the panel says with no block to show: none matches the search, or none at all.
export const emptyLineOf = (q: string): string =>
  q === ''
    ? i18n.t('prompts:studio.blockLibrary.none')
    : i18n.t('prompts:studio.blockLibrary.noMatch', { q });

// A block's text under its row: its first lines, until Show all.
export const BLOCK_TEXT_LINES = 8;

const linesOf = (text: string): string[] => text.split('\n');

export const foldsText = (text: string): boolean => linesOf(text).length > BLOCK_TEXT_LINES;

export const shownTextOf = (text: string, whole: boolean): string =>
  whole ? text : linesOf(text).slice(0, BLOCK_TEXT_LINES).join('\n');

// What a row's ⋯ offers: a built-in block is the platform's, only copied; a block of the member's
// is changed, copied or deleted (07-PROMPTS.md: no Edit nor Delete is rendered on a built-in one).
export type BlockAction = 'edit' | 'duplicate' | 'delete';

export interface BlockMenuItem {
  action: BlockAction;
  key: PromptsKey;
  // The menu item's own variant: Delete is said in the destructive tone.
  variant: 'default' | 'destructive';
}

export const BLOCK_MENU: Record<PromptBlockOrigin, readonly BlockMenuItem[]> = {
  builtin: [
    { action: 'duplicate', key: 'studio.blockLibrary.menu.duplicateAsYours', variant: 'default' },
  ],
  custom: [
    { action: 'edit', key: 'studio.blockLibrary.menu.edit', variant: 'default' },
    { action: 'duplicate', key: 'studio.blockLibrary.menu.duplicate', variant: 'default' },
    { action: 'delete', key: 'studio.blockLibrary.menu.delete', variant: 'destructive' },
  ],
};

// What a screen reader is told of a block inserted, the line the cursor is on after it; nothing
// when the editor was not there to take it.
export const insertedLineOf = (name: string, line: number | null): string =>
  line === null ? '' : i18n.t('prompts:studio.blockLibrary.inserted', { name, line });

// A block can be inserted while the draft is shown and typed in: not while a version is read or two
// texts compared, not in an archived prompt, not while a conflict pauses the typing.
export const insertableOf = (view: StudioView, editable: boolean, state: SaveStateKind): boolean =>
  view === 'draft' && editable && state !== 'conflict';

// Where a block goes, by the Studio's mode: in place of the editor's selection (Edit, Markdown,
// Split, Preview), or after the section chosen in Blocks — the end of the text when none is. A
// block dropped in the editor goes where it is dropped (block-drop.ts of @tillerly/ui).
const AT_THE_SELECTION: InsertPlace = { kind: 'selection' };

const PLACE_BY_MODE: Record<StudioMode, (chosen: ChosenSection | null) => InsertPlace> = {
  edit: () => AT_THE_SELECTION,
  markdown: () => AT_THE_SELECTION,
  preview: () => AT_THE_SELECTION,
  split: () => AT_THE_SELECTION,
  outline: (chosen) => ({ kind: 'after', section: chosen }),
};

export const insertPlaceOf = (mode: StudioMode, chosen: ChosenSection | null): InsertPlace =>
  PLACE_BY_MODE[mode](chosen);

import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import {
  CUSTOM_PROMPT_MAX_LENGTH,
  DRAFT_CHANGED,
  PROMPT_VERSION_DESCRIPTION_MAX_LENGTH,
  UNKNOWN_PLACEHOLDERS,
} from '@tillerly/contracts/custom-prompts/custom-prompts.constants';
import type {
  ActiveVersionView,
  PromptVersionSummary,
  PromptView,
  SaveVersionBody,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { count, date, dateTime, list } from '@tillerly/ui/lib/format/format';
import { ApiError } from '@/lib/http/client';
import { i18n } from '@/lib/i18n/i18n';
import type { SaveStateKind } from '@tillerly/ui/molecules/save-states';
import type { OutlineWords } from '@tillerly/ui/organisms/SectionOutline';
import type { SegmentedOption } from '@tillerly/ui/molecules/Segmented';
import type { TrailCrumb } from '@tillerly/ui/molecules/Trail';
import type { CursorPosition } from '@tillerly/ui/organisms/editor-text';
import { actorNameOf, actorsNameOf, type PromptsKey } from '../library';
import { libraryPromptPath, PROMPTS_PATH } from '../paths';

// The Prompt Studio (07-PROMPTS.md §2, D170): one Markdown text, five views of it, its draft saved
// by itself, its versions saved and activated from its header.

// The draft is saved this long after the last change (PUT /draft).
export const DRAFT_AUTOSAVE_MS = 2000;

// The five views of the text, in the order of the toolbar and of ⌥1–⌥5 (D170). Edit — the document
// drawn while it is typed — when the URL names none; Outline is Blocks, the text as its sections.
export const STUDIO_MODES = ['edit', 'markdown', 'preview', 'split', 'outline'] as const;
export type StudioMode = (typeof STUDIO_MODES)[number];
const DEFAULT_MODE: StudioMode = 'edit';

const MODE_WORD: Record<StudioMode, PromptsKey> = {
  edit: 'studio.modes.edit',
  markdown: 'studio.modes.markdown',
  preview: 'studio.modes.preview',
  split: 'studio.modes.split',
  outline: 'studio.modes.outline',
};

export const modeOptionsOf = (): SegmentedOption[] =>
  STUDIO_MODES.map((mode) => ({ value: mode, label: i18n.t(`prompts:${MODE_WORD[mode]}`) }));

// The URL's mode, or Edit for none or one the Studio does not have.
export const modeOf = (value: string | null): StudioMode =>
  STUDIO_MODES.find((mode) => mode === value) ?? DEFAULT_MODE;

// ⌥1 to ⌥5 (07-PROMPTS.md, Keyboard; not ⌘1…, the browser's tabs). Read by the key's place, not its
// character: ⌥1 types "¡" on a Mac.
const MODE_KEYS: Record<string, StudioMode> = {
  Digit1: 'edit',
  Digit2: 'markdown',
  Digit3: 'preview',
  Digit4: 'split',
  Digit5: 'outline',
};

export interface ModeKey {
  code: string;
  altKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
}

export const modeOfKey = ({ code, altKey, metaKey, ctrlKey }: ModeKey): StudioMode | null =>
  altKey && !metaKey && !ctrlKey ? (MODE_KEYS[code] ?? null) : null;

// What each mode shows of the text: the outline, the editor, the preview. The editor is never
// unmounted — its history and its text live across the modes —, only hidden, and drawn as a
// document in Edit alone.
export interface ModeLayout {
  outline: boolean;
  editor: boolean;
  preview: boolean;
  // The editor draws the text as a document (the live preview), not as its source.
  asDocument: boolean;
  // The columns of the editor panel: Split's two, side by side, 50/50.
  columns: string;
}

export const MODE_LAYOUT: Record<StudioMode, ModeLayout> = {
  edit: { outline: false, editor: true, preview: false, asDocument: true, columns: 'grid-cols-1' },
  markdown: {
    outline: false,
    editor: true,
    preview: false,
    asDocument: false,
    columns: 'grid-cols-1',
  },
  preview: {
    outline: false,
    editor: false,
    preview: true,
    asDocument: false,
    columns: 'grid-cols-1',
  },
  split: { outline: false, editor: true, preview: true, asDocument: false, columns: 'grid-cols-2' },
  outline: {
    outline: true,
    editor: false,
    preview: false,
    asDocument: false,
    columns: 'grid-cols-1',
  },
};

// A part of the body shown, or kept mounted and hidden.
export const shownClassOf = (shown: boolean): string => (shown ? 'min-h-0 min-w-0' : 'hidden');

// Preview's two views: the prompt alone, or what a session of the actor is told.
export const PREVIEW_KINDS = ['this', 'effective'] as const;
export type PreviewKind = (typeof PREVIEW_KINDS)[number];

export const previewKindOptionsOf = (): SegmentedOption[] => [
  { value: 'this', label: i18n.t('prompts:studio.preview.this') },
  { value: 'effective', label: i18n.t('prompts:studio.preview.effective') },
];

// The draft's state in words (07-PROMPTS.md, The draft and its states).
const DRAFT_STATE_WORD: Record<SaveStateKind, PromptsKey> = {
  saved: 'studio.draft.saved',
  unsaved: 'studio.draft.unsaved',
  saving: 'studio.draft.saving',
  failed: 'studio.draft.failed',
  conflict: 'studio.draft.conflict',
};

export const draftStateWordOf = (state: SaveStateKind): string =>
  i18n.t(`prompts:${DRAFT_STATE_WORD[state]}`);

export const savedAtOf = (updatedAt: string): string =>
  i18n.t('prompts:studio.draft.savedAt', { time: dateTime(updatedAt) });

// Leaving asks while the last changes are not in the draft: typed and not saved yet, being saved, a
// save refused, a conflict. A draft saved asks nothing: it is kept.
export const LEAVE_ASKS: Record<SaveStateKind, boolean> = {
  saved: false,
  unsaved: true,
  saving: true,
  failed: true,
  conflict: true,
};

// What a refused save of the draft is: changed elsewhere since it was read (409), or not saved.
export const draftFailureOf = (error: unknown): SaveStateKind =>
  error instanceof ApiError && error.code === DRAFT_CHANGED ? 'conflict' : 'failed';

// A version refused for its placeholders, said in the dialog with their names.
export const refusedForPlaceholders = (error: unknown): boolean =>
  error instanceof ApiError && error.code === UNKNOWN_PLACEHOLDERS;

export const unknownSentenceOf = (actors: readonly ActorType[], names: readonly string[]): string =>
  i18n.t('prompts:studio.saveVersion.unknown', {
    actor: actorsNameOf(actors),
    names: list(names.map((name) => `{{${name}}}`)),
  });

// The API refuses a draft over its bound (saveDraftBodySchema): the Studio keeps it, unsent.
export const fitsTheBound = (text: string): boolean => text.length <= CUSTOM_PROMPT_MAX_LENGTH;

// The status line's count: "12,480 of 100,000 characters", the API's bound.
export const characterCountOf = (length: number): string =>
  i18n.t('prompts:studio.status.characters', {
    count: length,
    length: count(length),
    max: count(CUSTOM_PROMPT_MAX_LENGTH),
  });

// Over the bound by this much; 0 within it.
export const tooLongByOf = (length: number): number =>
  Math.max(0, length - CUSTOM_PROMPT_MAX_LENGTH);

export const tooLongLineOf = (length: number): string =>
  i18n.t('prompts:studio.status.tooLong', {
    count: tooLongByOf(length),
    excess: count(tooLongByOf(length)),
  });

export const START_POSITION: CursorPosition = { line: 1, column: 1 };

export const positionLineOf = ({ line, column }: CursorPosition): string =>
  i18n.t('prompts:studio.status.position', { line: count(line), column: count(column) });

export const unknownCountLineOf = (unknown: number): string =>
  i18n.t('prompts:studio.status.unknown', { count: unknown });

// The newest version, which the header activates; none before the first.
export const newestVersionOf = (prompt: PromptView): PromptVersionSummary | null =>
  prompt.versions.at(-1) ?? null;

// The number Save version gives the draft.
export const nextVersionNumberOf = (prompt: PromptView): number =>
  (newestVersionOf(prompt)?.number ?? 0) + 1;

// Activate vN in the header: the newest version, when it is not the one that runs.
export const activateOfferOf = (
  prompt: PromptView,
  active: ActiveVersionView | null,
): PromptVersionSummary | null => {
  const newest = newestVersionOf(prompt);
  return newest === null || newest.id === active?.versionId ? null : newest;
};

// The version saved by its number, once the prompt is read again.
export const versionNumbered = (
  prompt: PromptView,
  number: number | null,
): PromptVersionSummary | null =>
  prompt.versions.find((version) => version.number === number) ?? null;

// The header's mark: "Active · v3" when a version of this prompt runs, else "Not active".
export const activeMarkOf = (promptId: string, active: ActiveVersionView | null): string =>
  active?.promptId === promptId
    ? i18n.t('prompts:studio.active', { number: active.number })
    : i18n.t('prompts:studio.notActive');

// The trail: Prompts / Resolver / the prompt's name — the actor's leading to its Library, the
// prompt chosen there.
export const trailOf = (actor: ActorType, promptId: string): TrailCrumb[] => [
  { label: i18n.t('prompts:page.title'), to: PROMPTS_PATH },
  { label: actorNameOf(actor), to: libraryPromptPath(actor, promptId) },
];

// A version opened read-only: its number and the day it was saved.
export const versionBandOf = (version: PromptVersionSummary): string =>
  i18n.t('prompts:studio.version.title', {
    number: version.number,
    date: date(version.createdAt),
  });

// A migrated prompt (fromFirstVersion) says so above its text until a version 2 is saved.
export const showsMigratedNotice = (prompt: PromptView): boolean =>
  prompt.fromFirstVersion && prompt.versions.length < 2;

// The text holds HTML, which the preview shows as text: said once, above it.
const HTML_TAG = /<\/?[a-zA-Z][^<>]*>|<!--/;

export const holdsHtml = (text: string): boolean => HTML_TAG.test(text);

// An image of the preview, as words.
export const imageLabelOf = (alt: string, url: string): string =>
  i18n.t('prompts:studio.preview.image', { alt, url });

// What the outline says of a section's lines.
export const lineCountOf = (lines: number): string =>
  i18n.t('prompts:studio.outline.lines', { count: lines, lines: count(lines) });

// The outline's words (SectionOutline is domain-free: its words are the feature's).
export const outlineWordsOf = (): OutlineWords => ({
  label: i18n.t('prompts:studio.outline.label'),
  preamble: i18n.t('prompts:studio.outline.preamble'),
  smallerMoves: i18n.t('prompts:studio.outline.smallerMoves'),
  insertHere: i18n.t('prompts:studio.outline.insertHere'),
  moveUp: (title) => i18n.t('prompts:studio.outline.moveUp', { title }),
  moveDown: (title) => i18n.t('prompts:studio.outline.moveDown', { title }),
  fold: (title) => i18n.t('prompts:studio.outline.fold', { title }),
  edit: (title) => i18n.t('prompts:studio.outline.edit', { title }),
  lines: lineCountOf,
  newSection: i18n.t('prompts:studio.outline.newSection'),
});

// A section that ended the text with no line break was given one, so it stays a section.
export const lineBreakAddedOf = (title: string): string =>
  i18n.t('prompts:studio.outline.lineBreakAdded', { title });

// The URL's search with one of its params set: the mode. The text read and the comparison are the
// history's (history/history.ts).
export const withParam = (
  params: URLSearchParams,
  name: string,
  value: string,
): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.set(name, value);
  return next;
};

// The description's count against the API's bound.
export const descriptionCountOf = (length: number): string =>
  i18n.t('prompts:studio.saveVersion.count', {
    length: count(length),
    max: count(PROMPT_VERSION_DESCRIPTION_MAX_LENGTH),
  });

// Save version's body: the description when one was written, else none (saveVersionBodySchema).
export const versionBodyOf = (description: string): SaveVersionBody => {
  const written = description.trim();
  return written === '' ? {} : { description: written };
};

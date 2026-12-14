import type {
  ActiveVersionView,
  ActorPromptsView,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { count, date, list, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { QueryState } from '@tillerly/ui/organisms/Async';
import type { SegmentedOption } from '@tillerly/ui/molecules/Segmented';
import type { CompareLayout, CompareWords } from '@tillerly/ui/organisms/text-compare';
import { revisionLineOf, type PromptsKey } from '../../library';
import { COMPARE_PARAM, VERSION_PARAM } from '@/lib/pages/paths/prompts';
import { nextVersionNumberOf, versionBandOf } from '../studio';

// The Version History of the Prompt Studio (07-PROMPTS.md, Version History): the draft, the
// versions newest first, the Default instructions the prompt started from and the current ones — each
// opened read-only, compared with another, a version restored or activated.

// What the history names: the draft, the version that runs, the Default instructions the prompt
// started from, the current ones — and a version of this prompt, by its number.
const NAMED_SIDES = ['draft', 'active', 'origin', 'default'] as const;
type NamedSide = (typeof NAMED_SIDES)[number];
// The Version History's rules: the sides it offers and how the URL names them — a text read or a
// comparison, never both —, where a side's text comes from, the rows' lines, Restore's words,
// Compare's words and layouts. A side is one the history names, or a version by its number.
export type HistorySide = NamedSide | number;

const isNamed = (side: HistorySide): side is NamedSide => typeof side === 'string';

// A side as the URL writes it, and back: `draft`, `active`, `origin`, `default`, or a number.
export const sideValueOf = (side: HistorySide): string => String(side);

const versionNumberOf = (value: string): number | null => {
  const number = Number(value);
  return /^\d+$/.test(value) && number > 0 ? number : null;
};

export const sideOf = (value: string): HistorySide | null =>
  NAMED_SIDES.find((side) => side === value) ?? versionNumberOf(value);

// The versions, newest first: the order of the history and of its pickers.
export const newestFirstOf = (prompt: PromptView): PromptVersionSummary[] =>
  prompt.versions.slice().reverse();

const activeSidesOf = (active: ActiveVersionView | null): HistorySide[] =>
  active === null ? [] : ['active'];

const originSidesOf = (prompt: PromptView): HistorySide[] =>
  prompt.originRevision === null ? [] : ['origin'];

// Every side the history offers, in its order: the active version only when one runs, the Default
// instructions the prompt started from only when it started from them (07-PROMPTS.md: "absent on a
// prompt made blank or from another prompt").
export const offeredSidesOf = (prompt: PromptView, part: ActorPromptsView): HistorySide[] =>
  Array.of<HistorySide>('draft').concat(
    activeSidesOf(part.active),
    newestFirstOf(prompt).map((version) => version.number),
    originSidesOf(prompt),
    'default',
  );

const offered = (side: HistorySide | null, sides: readonly HistorySide[]): HistorySide | null =>
  side !== null && sides.includes(side) ? side : null;

// What can be opened read-only (?version=): a version, the Default instructions the prompt started
// from, the current ones. The draft is the editor; the active version is a version, by its number.
const READABLE: Record<NamedSide, boolean> = {
  draft: false,
  active: false,
  origin: true,
  default: true,
};

const isReadable = (side: HistorySide): boolean => !isNamed(side) || READABLE[side];

// The URL's ?version=, when the history offers it and it reads; none: the draft.
export const readingOf = (
  value: string | null,
  sides: readonly HistorySide[],
): HistorySide | null => {
  const side = offered(sideOf(value ?? ''), sides);
  return side !== null && isReadable(side) ? side : null;
};

// Two sides compared: the first on the left (its lines removed), the second on the right.
export interface ComparePair {
  first: HistorySide;
  second: HistorySide;
}

const COMPARE_JOIN = '..';

export const compareValueOf = ({ first, second }: ComparePair): string =>
  `${sideValueOf(first)}${COMPARE_JOIN}${sideValueOf(second)}`;

// The URL's ?compare=<a>..<b>, when the history offers both sides; none: no comparison.
export const compareOf = (
  value: string | null,
  sides: readonly HistorySide[],
): ComparePair | null => {
  const parts = (value ?? '').split(COMPARE_JOIN);
  const first = offered(sideOf(parts.at(0) ?? ''), sides);
  const second = offered(sideOf(parts.at(1) ?? ''), sides);
  return parts.length === 2 && first !== null && second !== null ? { first, second } : null;
};

// What the URL says the editor panel shows: a text read (?version=), a comparison (?compare=), or
// neither — the draft. Each is opened alone.
interface ViewParams {
  version: string | null;
  compare: string | null;
}

const setOrDelete = (params: URLSearchParams, name: string, value: string | null): void => {
  if (value === null) {
    params.delete(name);
  } else {
    params.set(name, value);
  }
};

const withViewOf = (params: URLSearchParams, view: ViewParams): URLSearchParams => {
  const next = new URLSearchParams(params);
  setOrDelete(next, VERSION_PARAM, view.version);
  setOrDelete(next, COMPARE_PARAM, view.compare);
  return next;
};

// A side chosen in the history: read-only, or the draft again.
export const withSideOf = (params: URLSearchParams, side: HistorySide): URLSearchParams =>
  withViewOf(params, { version: isReadable(side) ? sideValueOf(side) : null, compare: null });

export const withCompareOf = (params: URLSearchParams, pair: ComparePair | null): URLSearchParams =>
  withViewOf(params, { version: null, compare: pair === null ? null : compareValueOf(pair) });

// What the editor panel shows: the draft, a text read, or a comparison — a comparison over a text read.
export type StudioView = 'draft' | 'reading' | 'compare';

export const studioViewOf = (
  reading: HistorySide | null,
  compare: ComparePair | null,
): StudioView => {
  if (compare !== null) {
    return 'compare';
  }
  return reading === null ? 'draft' : 'reading';
};

// The row the history marks as shown.
export const shownSideOf = (
  reading: HistorySide | null,
  compare: ComparePair | null,
): HistorySide => compare?.first ?? reading ?? 'draft';

// A side by its name, as a row or a picker says it.
const SIDE_NAME: Record<NamedSide, PromptsKey> = {
  draft: 'studio.history.draft',
  active: 'studio.history.active',
  origin: 'studio.history.origin',
  default: 'studio.history.default',
};

export const sideNameOf = (side: HistorySide): string =>
  isNamed(side)
    ? i18n.t(`prompts:${SIDE_NAME[side]}`)
    : i18n.t('prompts:studio.history.version', { number: side });

// A side inside a sentence: "version 2", "the draft".
const SIDE_IN_SENTENCE: Record<NamedSide, PromptsKey> = {
  draft: 'studio.compare.inSentence.draft',
  active: 'studio.compare.inSentence.active',
  origin: 'studio.compare.inSentence.origin',
  default: 'studio.compare.inSentence.default',
};

const sideInSentenceOf = (side: HistorySide): string =>
  isNamed(side)
    ? i18n.t(`prompts:${SIDE_IN_SENTENCE[side]}`)
    : i18n.t('prompts:studio.compare.inSentence.version', { number: side });

// Where a side's text comes from: the Studio itself (the draft as typed, the Default instructions the
// library read), a version (this prompt's, or the active one, maybe another prompt's), a revision.
interface VersionRef {
  promptId: string;
  number: number;
}

export interface SideSource {
  local: string | null;
  version: VersionRef | null;
  revision: string | null;
}

// What the Studio has of a side's text, read nowhere else.
export interface SideFacts {
  prompt: PromptView;
  part: ActorPromptsView;
  // The draft as typed now.
  draftText: string;
}

const activeRefOf = (active: ActiveVersionView | null): VersionRef | null =>
  active === null ? null : { promptId: active.promptId, number: active.number };

const NAMED_SOURCE: Record<NamedSide, (facts: SideFacts) => SideSource> = {
  draft: (facts) => ({ local: facts.draftText, version: null, revision: null }),
  active: (facts) => ({ local: null, version: activeRefOf(facts.part.active), revision: null }),
  origin: (facts) => ({ local: null, version: null, revision: facts.prompt.originRevision }),
  default: (facts) => ({ local: facts.part.default.instructions, version: null, revision: null }),
};

export const sideSourceOf = (facts: SideFacts, side: HistorySide): SideSource =>
  isNamed(side)
    ? NAMED_SOURCE[side](facts)
    : { local: null, version: { promptId: facts.prompt.id, number: side }, revision: null };

// A text in the shape Async reads: ready, or read by a query.
const readyText = (text: string): QueryState<string> => ({
  data: text,
  error: null,
  isLoadingError: false,
  isRefetchError: false,
});

const textOf = (query: QueryState<{ text: string }>): QueryState<string> => ({
  data: query.data?.text,
  error: query.error,
  isLoadingError: query.isLoadingError,
  isRefetchError: query.isRefetchError,
});

// A side's text, from where its source says: the Studio's, the version read, or the revision read.
export const sideTextOf = (
  source: SideSource,
  version: QueryState<{ text: string }>,
  revision: QueryState<{ text: string }>,
): QueryState<string> => {
  if (source.local !== null) {
    return readyText(source.local);
  }
  return textOf(source.version === null ? revision : version);
};

// Two texts read: both, or the first failure, or still reading.
export interface TextPair {
  first: string;
  second: string;
}

export const bothOf = (
  first: QueryState<string>,
  second: QueryState<string>,
): QueryState<TextPair> => ({
  data:
    first.data === undefined || second.data === undefined
      ? undefined
      : { first: first.data, second: second.data },
  error: first.isLoadingError ? first.error : second.error,
  isLoadingError: first.isLoadingError || second.isLoadingError,
  isRefetchError: first.isRefetchError || second.isRefetchError,
});

// A version saved is trimmed: the draft is the same as it when only that differs.
const sameText = (draft: string, version: string): boolean => draft.trim() === version.trim();

// The draft's row: when it changed, and whether it differs from the newest version, once read.
export const draftLineOf = (
  savedAt: string,
  newest: PromptVersionSummary | null,
  newestText: string | undefined,
  draftText: string,
): string => {
  const when = relative(savedAt);
  if (newest === null || newestText === undefined) {
    return i18n.t('prompts:studio.history.draftChanged', { when });
  }
  const versus = sameText(draftText, newestText)
    ? i18n.t('prompts:studio.history.sameAs', { number: newest.number })
    : i18n.t('prompts:studio.history.changedSince', { number: newest.number });
  return i18n.t('prompts:studio.history.draftVersus', { when, versus });
};

// A version's row: its description, else none; its day.
export const versionDayOf = (version: PromptVersionSummary): string => date(version.createdAt);

export const isActiveVersion = (
  version: PromptVersionSummary,
  active: ActiveVersionView | null,
): boolean => active?.versionId === version.id;

// The header's one primary action (D170): Save version on the draft, Activate on a version read that
// does not run, none on the version that runs, on the Default instructions, in a comparison — nor
// ever for an archived prompt.
export type HeaderAction =
  { kind: 'save' } | { kind: 'activate'; version: PromptVersionSummary } | { kind: 'none' };

const NO_ACTION: HeaderAction = { kind: 'none' };

export const headerActionOf = (
  prompt: PromptView,
  active: ActiveVersionView | null,
  view: StudioView,
  reading: HistorySide | null,
): HeaderAction => {
  if (prompt.archived) {
    return NO_ACTION;
  }
  if (view === 'draft') {
    return { kind: 'save' };
  }
  const version = view === 'reading' && reading !== null ? versionOfSide(prompt, reading) : null;
  return version !== null && !isActiveVersion(version, active)
    ? { kind: 'activate', version }
    : NO_ACTION;
};

// The row's point on the history's line: the draft's, the version that runs, any other version, and
// what is Tillerly's.
export type HistoryPoint = 'draft' | 'active' | 'version' | 'locked';

export const versionPointOf = (
  version: PromptVersionSummary,
  active: ActiveVersionView | null,
): HistoryPoint => (isActiveVersion(version, active) ? 'active' : 'version');

// No version yet: the history says when one will appear.
export const hasNoVersion = (prompt: PromptView): boolean => prompt.versions.length === 0;

// The origin's row: its revision, and the day it was first seen once read.
export const originLineOf = (hash: string, firstSeenAt: string | undefined): string =>
  firstSeenAt === undefined
    ? revisionLineOf(hash)
    : i18n.t('prompts:studio.history.originLine', {
        revision: revisionLineOf(hash),
        date: date(firstSeenAt),
      });

// The current default's row: whether it changed since the prompt started from it (the two hashes
// compared); for a prompt not started from it, its revision.
export const defaultLineOf = (prompt: PromptView, part: ActorPromptsView): string => {
  if (prompt.originRevision === null) {
    return revisionLineOf(part.default.instructionsRevision);
  }
  return prompt.originRevision === part.default.instructionsRevision
    ? i18n.t('prompts:studio.history.unchanged')
    : i18n.t('prompts:studio.history.defaultChanged');
};

// A version's menu offers Compare with the active version when another version runs.
export const comparesWithActive = (
  version: PromptVersionSummary,
  active: ActiveVersionView | null,
): boolean => active !== null && active.versionId !== version.id;

// A text read: its band over the text, the lock and what it is.
export const readingBandOf = (prompt: PromptView, side: HistorySide): string => {
  const version = prompt.versions.find((summary) => summary.number === side);
  if (version !== undefined) {
    return versionBandOf(version);
  }
  return i18n.t('prompts:studio.history.readOnly', { name: sideNameOf(side) });
};

// The version of this prompt a side reads, for Restore and Activate on its band.
export const versionOfSide = (prompt: PromptView, side: HistorySide): PromptVersionSummary | null =>
  prompt.versions.find((version) => version.number === side) ?? null;

// Restore, asked first (07-PROMPTS.md, Restore): what becomes of the draft and the later versions.
export const restoreLabelOf = (prompt: PromptView): string =>
  i18n.t('prompts:studio.restore.confirm', { next: nextVersionNumberOf(prompt) });

const restoreTitleOf = (prompt: PromptView, version: PromptVersionSummary): string =>
  i18n.t('prompts:studio.restore.title', {
    number: version.number,
    next: nextVersionNumberOf(prompt),
  });

// The question's words; none while it is closed.
export interface ConfirmWords {
  title: string;
  description: string;
  confirmLabel: string;
}

const CLOSED: ConfirmWords = { title: '', description: '', confirmLabel: '' };

export const restoreWordsOf = (
  prompt: PromptView,
  version: PromptVersionSummary | null,
): ConfirmWords =>
  version === null
    ? CLOSED
    : {
        title: restoreTitleOf(prompt, version),
        description: restoreDescriptionOf(prompt, version),
        confirmLabel: restoreLabelOf(prompt),
      };

const laterNumbersOf = (prompt: PromptView, version: PromptVersionSummary): string[] =>
  prompt.versions
    .filter((later) => later.number > version.number)
    .map((later) => String(later.number));

const restoreDescriptionOf = (prompt: PromptView, version: PromptVersionSummary): string => {
  const later = laterNumbersOf(prompt, version);
  const next = nextVersionNumberOf(prompt);
  return later.length === 0
    ? i18n.t('prompts:studio.restore.description', { next })
    : i18n.t('prompts:studio.restore.descriptionKept', {
        next,
        count: later.length,
        later: list(later),
      });
};

export const restoredOf = (restored: PromptVersionSummary, from: number): string =>
  i18n.t('prompts:studio.restore.done', { next: restored.number, number: from });

// Compare's layouts, as its Segmented offers them.
const LAYOUT_WORD: Record<CompareLayout, PromptsKey> = {
  sideBySide: 'studio.compare.sideBySide',
  unified: 'studio.compare.unified',
};

export const layoutOptionsOf = (): SegmentedOption[] =>
  (['sideBySide', 'unified'] as const).map((layout) => ({
    value: layout,
    label: i18n.t(`prompts:${LAYOUT_WORD[layout]}`),
  }));

// The layout a comparison opens in: side by side on a wide window, one column on a narrow one, where
// two would each be too narrow to read (07-PROMPTS.md, Compare). Either can be chosen after.
export const firstLayoutOf = (wide: boolean): CompareLayout => (wide ? 'sideBySide' : 'unified');

export const layoutOf = (value: string): CompareLayout =>
  value === 'unified' ? 'unified' : 'sideBySide';

export const changeCountLineOf = (changes: number): string =>
  i18n.t('prompts:studio.compare.changes', { count: changes, changes: count(changes) });

// Two texts the same: said instead of an empty comparison.
export const sameTextsOf = ({ first, second }: ComparePair): string =>
  i18n.t('prompts:studio.compare.same', {
    first: sideInSentenceOf(first),
    second: sideInSentenceOf(second),
  });

export const compareWordsOf = ({ first, second }: ComparePair): CompareWords => ({
  first: sideNameOf(first),
  second: sideNameOf(second),
  unchangedLines: i18n.t('prompts:studio.compare.unchangedLines'),
});

// The pickers' choices: every side the history offers.
export const sideOptionsOf = (sides: readonly HistorySide[]): SegmentedOption[] =>
  sides.map((side) => ({ value: sideValueOf(side), label: sideNameOf(side) }));

// The foot's Compare… starts on the newest version against the draft; none yet: the current default.
export const firstCompareOf = (prompt: PromptView): ComparePair => ({
  first: prompt.versions.at(-1)?.number ?? 'default',
  second: 'draft',
});

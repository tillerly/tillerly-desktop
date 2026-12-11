import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  ActiveVersionView,
  ActorPromptsView,
  PromptLibraryView,
  PromptSummary,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { promptActorParamSchema } from '@tillerly/contracts/custom-prompts/custom-prompts.validators';
import type { ParseKeys } from 'i18next';
import { count, date, either, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { FactRow } from '@tillerly/ui/molecules/FactRows';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';

// The Prompt Library of an actor (07-PROMPTS.md §1): which prompt its sessions run, the member's
// Custom prompts and the Default prompt — how each reads.

export type PromptsKey = ParseKeys<'prompts'>;

// The four actors, in the API's order: the sidebar lists them whether the library was read or not.
export const PROMPT_ACTORS: readonly ActorType[] = promptActorParamSchema.options;

// Prompts opens on the first.
export const FIRST_ACTOR: ActorType = 'triage';

const ACTOR_WORD: Record<ActorType, PromptsKey> = {
  triage: 'actors.triage',
  resolver: 'actors.resolver',
  planner: 'actors.planner',
  publisher: 'actors.publisher',
};

export const actorNameOf = (actor: ActorType): string => i18n.t(`prompts:${ACTOR_WORD[actor]}`);

// The actors a sentence names, any one of them: "Resolver", "Triage or Planner" (a block's).
export const actorsNameOf = (actors: readonly ActorType[]): string =>
  either(actors.map(actorNameOf));

// One actor's part of the library — the API lists all four —; none before the library is read.
export const actorPromptsOf = (
  library: PromptLibraryView | undefined,
  actor: ActorType,
): ActorPromptsView | null => library?.actors.find((part) => part.actorType === actor) ?? null;

// The Custom prompt the detail pane shows: the URL's (?prompt=) while it is one of the actor's open
// prompts, else none — the Default prompt. A prompt archived, here or from another tab, leaves the
// library on its next read, and its detail with it, whatever the URL still says.
export const chosenPromptOf = (part: ActorPromptsView, promptId: string | null): string | null =>
  part.prompts.some((prompt) => prompt.id === promptId) ? promptId : null;

// The member's prompts, newest first: the API lists them oldest first, an order a refresh keeps.
export const promptsShownOf = (prompts: readonly PromptSummary[]): PromptSummary[] =>
  prompts.slice().reverse();

// What an actor's sessions run: its glyph, a green check for a version, a dashed ring for the
// Default prompt.
export const runsGlyphOf = (active: ActiveVersionView | null): GlyphState =>
  active === null ? 'unset' : 'done';

// The line under an actor in the sidebar.
export const runsLineOf = (active: ActiveVersionView | null): string =>
  active === null
    ? i18n.t('prompts:list.runsDefault')
    : i18n.t('prompts:list.runsVersion', { name: active.name, number: active.number });

export const promptCountOf = (prompts: readonly PromptSummary[]): string =>
  i18n.t('prompts:header.count', { count: prompts.length });

export const isActivePrompt = (promptId: string, active: ActiveVersionView | null): boolean =>
  active?.promptId === promptId;

// The mark of the prompt that holds the version that runs.
export const ACTIVE_BADGE: ToneLabel<'prompts'> = { tone: 'ok', label: 'custom.active' };

// The second line of a prompt's row: its latest version, else none yet, and when its draft changed.
export const promptLineOf = ({ latestVersion, draftUpdatedAt }: PromptSummary): string =>
  latestVersion === null
    ? i18n.t('prompts:custom.noVersion', { when: relative(draftUpdatedAt) })
    : i18n.t('prompts:custom.version', { number: latestVersion, when: relative(draftUpdatedAt) });

// The name a new prompt starts with: "Resolver prompt", else the first "Resolver prompt N" free.
// Of the first name and the numbered ones from 2 to one past the member's prompts, one is free.
export const newPromptNameOf = (actor: ActorType, prompts: readonly PromptSummary[]): string => {
  const taken = new Set(prompts.map((prompt) => prompt.name));
  const actorName = actorNameOf(actor);
  const first: string = i18n.t('prompts:newPrompt.defaultName', { actor: actorName });
  const numbered = Array.from({ length: prompts.length + 1 }, (_, index): string =>
    i18n.t('prompts:newPrompt.numberedName', { actor: actorName, number: index + 2 }),
  );
  return [first].concat(numbered).find((name) => !taken.has(name)) ?? first;
};

// A prompt duplicated is named after it.
export const duplicateNameOf = (name: string): string => i18n.t('prompts:duplicate.name', { name });

// The versions a prompt's detail lists: its last five, newest first.
export const RECENT_VERSIONS = 5;

export const recentVersionsOf = (
  versions: readonly PromptVersionSummary[],
): PromptVersionSummary[] => versions.slice(-RECENT_VERSIONS).reverse();

// Its latest version, which Duplicate starts from: none before its first.
export const latestVersionOf = (prompt: PromptView): PromptVersionSummary | null =>
  prompt.versions.at(-1) ?? null;

// The versions Activate offers, newest first: on the prompt that runs, every one but the version
// that runs.
export const activateChoicesOf = (
  prompt: PromptView,
  active: ActiveVersionView | null,
): PromptVersionSummary[] =>
  prompt.versions
    .slice()
    .reverse()
    .filter((version) => version.id !== active?.versionId);

// The version that runs, when this prompt holds it.
export const runningVersionOf = (
  promptId: string,
  active: ActiveVersionView | null,
): ActiveVersionView | null => (isActivePrompt(promptId, active) ? active : null);

// A version, as a menu offers it: its number, and its description when it has one.
export const versionChoiceOf = ({ number, description }: PromptVersionSummary): string =>
  description === null
    ? i18n.t('prompts:activate.version', { number })
    : i18n.t('prompts:activate.versionDescribed', { number, description });

// A version, as a prompt's detail lists it: its description, else none.
export const versionDescriptionOf = ({ description }: PromptVersionSummary): string =>
  description ?? i18n.t('prompts:detail.noDescription');

// The facts of a Custom prompt, in its detail: when its draft last changed, how many versions it has.
// When it was created is not in the contract.
export const promptFactsOf = (prompt: PromptView): FactRow[] => [
  { label: i18n.t('prompts:detail.draftChanged'), value: relative(prompt.draft.updatedAt) },
  {
    label: i18n.t('prompts:detail.versionCount'),
    value: count(prompt.versions.length),
    mono: true,
  },
];

// What Activate's question says it replaces: the Default prompt, or the version that runs.
export const activateDescriptionOf = (
  actor: ActorType,
  active: ActiveVersionView | null,
): string =>
  active === null
    ? i18n.t('prompts:activate.insteadOfDefault', { actor: actorNameOf(actor) })
    : i18n.t('prompts:activate.insteadOfVersion', {
        actor: actorNameOf(actor),
        name: active.name,
        number: active.number,
      });

// What a prompt was made from, when it was made from the Default instructions: the day that text
// was first seen. A prompt made blank, or from another prompt's version, says nothing.
export const madeFromOf = (firstSeenAt: string): string =>
  i18n.t('prompts:detail.fromDefault', { date: date(firstSeenAt) });

// A revision, as the page shows it: its first seven characters, as a commit is.
const REVISION_SHOWN = 7;

export const revisionLineOf = (hash: string): string =>
  i18n.t('prompts:defaultDetail.revision', { revision: hash.slice(0, REVISION_SHOWN) });

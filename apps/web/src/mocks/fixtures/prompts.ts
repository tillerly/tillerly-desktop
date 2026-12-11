import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  PromptBlockOrigin,
  PromptBlockView,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import type {
  ActiveVersionView,
  ActorPromptsView,
  PromptLibraryView,
  PromptSummary,
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The library a test reads: the four actors in the API's order, short texts.

export const CORE_REVISION = 'c0ffee'.padEnd(64, '0');
export const INSTRUCTIONS_REVISION = '3f9a2c1'.padEnd(64, '0');
export const DRAFT_CHANGED_AT = '2026-11-25T10:00:00.000Z';
export const VERSION_SAVED_AT = '2026-11-20T09:00:00.000Z';

// The Default instructions of each actor, short enough to read in a test.
export const DEFAULT_INSTRUCTIONS: Record<ActorType, string> = {
  triage: 'Triage the errors of {{repoName}} in {{triageWindow}}.',
  resolver: 'Resolve the tickets of {{repoName}} in {{worktreesDir}}.',
  planner: 'Plan {{planTitle}} over {{repositories}}.',
  publisher: 'Publish {{planTitle}}.',
};

// The Core instructions: eight lines, two past the six the Library shows folded.
export const CORE_TEXT = Array.from({ length: 8 }, (_, index) => `Core line ${index + 1}.`).join(
  '\n',
);

// An actor with the prompts given, the version that runs when one does, and its Policy note.
export const actorPrompts = (
  actorType: ActorType,
  prompts: PromptSummary[] = [],
  active: ActiveVersionView | null = null,
  policyNote = '',
): ActorPromptsView => ({
  actorType,
  default: {
    core: CORE_TEXT,
    instructions: DEFAULT_INSTRUCTIONS[actorType],
    coreRevision: CORE_REVISION,
    instructionsRevision: INSTRUCTIONS_REVISION,
  },
  prompts,
  active,
  placeholders: ['repoName'],
  policyNote,
});

// GET /api/prompts: every actor on its Default prompt, but the parts given.
export const libraryView = (...parts: ActorPromptsView[]): PromptLibraryView => ({
  actors: Array.of<ActorType>('triage', 'resolver', 'planner', 'publisher').map(
    (actorType) => parts.find((part) => part.actorType === actorType) ?? actorPrompts(actorType),
  ),
});

// A prompt as the library lists it.
export const promptSummary = (
  id: string,
  name: string,
  latestVersion: number | null,
  fromFirstVersion = false,
): PromptSummary => ({
  id,
  name,
  latestVersion,
  draftUpdatedAt: DRAFT_CHANGED_AT,
  fromFirstVersion,
});

// Its versions 1 to n, each saved with a description but the first.
export const versionsOf = (promptId: string, count: number): PromptVersionSummary[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${promptId}-v${index + 1}`,
    number: index + 1,
    description: index === 0 ? null : `Change ${index + 1}`,
    createdAt: VERSION_SAVED_AT,
  }));

// GET /api/prompts/:id: the prompt of the summary, its versions as many as its latest.
export const promptView = (
  actorType: ActorType,
  summary: PromptSummary,
  originRevision: string | null = null,
  archived = false,
): PromptView => ({
  id: summary.id,
  actorType,
  name: summary.name,
  originRevision,
  fromFirstVersion: summary.fromFirstVersion,
  archived,
  draft: { text: 'Resolve carefully.', updatedAt: summary.draftUpdatedAt },
  versions: versionsOf(summary.id, summary.latestVersion ?? 0),
});

// The version of a prompt that runs.
export const activeVersion = (summary: PromptSummary, number: number): ActiveVersionView => ({
  promptId: summary.id,
  versionId: `${summary.id}-v${number}`,
  number,
  name: summary.name,
});

// A block's id from its name: a built-in one's readable ("Role & objective" is role-objective), a
// custom one's prefixed, as a generated id would never be readable.
const blockIdOf = (origin: PromptBlockOrigin, name: string): string => {
  const words = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return origin === 'custom' ? `block-${words}` : words;
};

// A block of the library (GET /api/prompt-blocks): built in or the member's, for the actors given,
// with no description.
export const promptBlock = (
  origin: PromptBlockOrigin,
  name: string,
  actors: ActorType[],
  text: string,
): PromptBlockView => ({
  id: blockIdOf(origin, name),
  origin,
  name,
  description: null,
  actors,
  text,
});

import type { ActorType } from '@tillerly/contracts/actors/actors.types';

// The routes of Prompts and the queries of their URLs (07-PROMPTS.md, Routes): an actor's Prompt
// Library, the Prompt Studio on a Custom prompt, and the version, comparison and mode it opens on.
//
// Prompts opens on the first actor's Prompt Library (07-PROMPTS.md, Routes).
export const PROMPTS_PATH = '/prompts';

// The Prompt Library of an actor.
export const PROMPTS_ACTOR_ROUTE = `${PROMPTS_PATH}/:actor`;

// A Custom prompt of an actor: the Prompt Studio.
export const PROMPT_ROUTE = `${PROMPTS_ACTOR_ROUTE}/:promptId`;

// The query of the Library's Custom prompt chosen in its detail pane; none: the Default prompt.
export const PROMPT_PARAM = 'prompt';

// The query of a version of the prompt, which the Studio opens read-only — or `origin` and `default`,
// the Default instructions the prompt started from and the current ones.
export const VERSION_PARAM = 'version';

// The query of a comparison in the Studio: `<a>..<b>`, each `draft`, `active`, a version's number,
// `origin` or `default` (07-PROMPTS.md, Routes).
export const COMPARE_PARAM = 'compare';

// The query of the Studio's mode: one of STUDIO_MODES (Edit, Markdown, Preview, Split, Outline);
// Edit when absent.
export const MODE_PARAM = 'mode';

export const promptsActorPath = (actor: ActorType): string => `${PROMPTS_PATH}/${actor}`;

// The Library of an actor, a Custom prompt of it chosen.
export const libraryPromptPath = (actor: ActorType, promptId: string): string =>
  `${promptsActorPath(actor)}?${new URLSearchParams({ [PROMPT_PARAM]: promptId }).toString()}`;

// The Prompt Studio on a Custom prompt.
export const promptPath = (actor: ActorType, promptId: string): string =>
  `${promptsActorPath(actor)}/${encodeURIComponent(promptId)}`;

// A version of a prompt, read-only in the Studio, as a session's Prompt fact links to the one it ran.
export const promptVersionPath = (actor: ActorType, promptId: string, number: number): string =>
  `${promptPath(actor, promptId)}?${new URLSearchParams({ [VERSION_PARAM]: String(number) }).toString()}`;

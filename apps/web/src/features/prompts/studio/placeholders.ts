import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import {
  CUSTOM_PROMPT_PLACEHOLDERS,
  CUSTOM_PROMPT_PLACEHOLDER_PATTERNS,
  PROMPT_PLACEHOLDER_PATTERN,
} from '@tillerly/contracts/custom-prompts/custom-prompts.constants';
import type { PlaceholderSpec } from '@tillerly/ui/organisms/placeholder-marks';
import { prompts } from '@/lib/i18n/en/prompts';
import { i18n } from '@/lib/i18n/i18n';
import { actorsNameOf } from '../library';

// The placeholders of a prompt (07-PROMPTS.md, Markdown): which its actors' sessions fill, what each
// means, and the spec the editor of @tillerly/ui marks and offers them by (D178).

// The names the sessions of a text's actors fill, and those they fill by a pattern (a plan's
// repositoryPath<n>): a prompt's one actor, as the library lists them; a block's actors, any of them
// (a block is inserted into one actor's prompt, whose version is checked again).
export interface KnownPlaceholders {
  actors: readonly ActorType[];
  names: readonly string[];
}

export const isKnown = (known: KnownPlaceholders, name: string): boolean =>
  known.names.includes(name) ||
  known.actors.some((actor) =>
    CUSTOM_PROMPT_PLACEHOLDER_PATTERNS[actor].some((pattern) => pattern.test(name)),
  );

// What a block's text may name: what any of its actors fills (CUSTOM_PROMPT_PLACEHOLDERS, the API's
// list), each once.
export const blockPlaceholdersOf = (actors: readonly ActorType[]): KnownPlaceholders => ({
  actors,
  names: Array.from(new Set(actors.flatMap((actor) => CUSTOM_PROMPT_PLACEHOLDERS[actor]))),
});

// The names a text writes, each once, in the order they first appear.
export const placeholdersIn = (text: string): string[] =>
  Array.from(
    new Set(
      Array.from(text.matchAll(new RegExp(PROMPT_PLACEHOLDER_PATTERN, 'g')), (match) => match[1]),
    ),
  );

// Those its actor's sessions never fill: a version naming one is refused (UnknownPlaceholders).
export const unknownPlaceholdersOf = (text: string, known: KnownPlaceholders): string[] =>
  placeholdersIn(text).filter((name) => !isKnown(known, name));

// What a placeholder is filled with, in words (the web's bundle). A plan's repositoryPath<n> by its
// pattern; a name the bundle does not have shows alone.
const REPOSITORY_PATH = /^repositoryPath\d+$/;

type MeaningKey = keyof typeof prompts.placeholders;

const hasMeaning = (key: string): key is MeaningKey => Object.hasOwn(prompts.placeholders, key);

const meaningKeyOf = (name: string): string =>
  REPOSITORY_PATH.test(name) ? 'repositoryPath' : name;

export const meaningOf = (name: string): string | null => {
  const key = meaningKeyOf(name);
  return hasMeaning(key) ? i18n.t(`prompts:placeholders.${key}` as const) : null;
};

// An unknown placeholder, said where it is: "Not filled for the Resolver".
export const unknownLineOf = (actors: readonly ActorType[]): string =>
  i18n.t('prompts:studio.effective.unknown', { actor: actorsNameOf(actors) });

// The hover of a placeholder: its meaning, or that none of its actors fills it.
export const placeholderTitleOf = (known: KnownPlaceholders, name: string): string =>
  isKnown(known, name) ? (meaningOf(name) ?? name) : unknownLineOf(known.actors);

// The placeholders as the editor of @tillerly/ui reads them (D178): the API's pattern, the names to
// offer, and this feature's words for each.
export const placeholderSpecOf = (known: KnownPlaceholders): PlaceholderSpec => ({
  pattern: PROMPT_PLACEHOLDER_PATTERN,
  names: known.names,
  isKnown: (name) => isKnown(known, name),
  titleOf: (name) => placeholderTitleOf(known, name),
  meaningOf,
});

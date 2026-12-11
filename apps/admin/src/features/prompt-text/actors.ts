import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { promptActorParamSchema } from '@tillerly/contracts/custom-prompts/custom-prompts.validators';
import type { ParseKeys } from 'i18next';
import { either } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';

// The four actors, in the API's order: a block is checked for any of them.
export const PROMPT_ACTORS: readonly ActorType[] = promptActorParamSchema.options;

const ACTOR_WORD: Record<ActorType, ParseKeys<'prompts'>> = {
  triage: 'actors.triage',
  resolver: 'actors.resolver',
  planner: 'actors.planner',
  publisher: 'actors.publisher',
};

export const actorNameOf = (actor: ActorType): string => i18n.t(`prompts:${ACTOR_WORD[actor]}`);

// The actors a sentence names, any one of them: "Resolver", "Triage or Planner" (a block's).
export const actorsNameOf = (actors: readonly ActorType[]): string =>
  either(actors.map(actorNameOf));

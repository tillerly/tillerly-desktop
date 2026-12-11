import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// Who added a human action, as its line says it.
export type HumanActionAuthor = 'triage' | 'resolver' | 'dashboard';

// A resolver's item that names no slot is said as resolver 1's: the first resolver of its owner.
export const FIRST_RESOLVER_SLOT = 1;

// The triage and the resolvers add items through their tools. The planner and the publisher add
// none: an item of theirs would be the service's, as the items with no actor are (a plan's
// "remove the link" items).
const AUTHOR_OF_ACTOR: Record<ActorType, HumanActionAuthor> = {
  triage: 'triage',
  resolver: 'resolver',
  planner: 'dashboard',
  publisher: 'dashboard',
};

export const authorOf = ({
  actorType,
  slot,
}: Pick<HumanActionView, 'actorType' | 'slot'>): { author: HumanActionAuthor; slot: number } => ({
  author: actorType === null ? 'dashboard' : AUTHOR_OF_ACTOR[actorType],
  slot: slot ?? FIRST_RESOLVER_SLOT,
});

import type { EveryActor } from './actors.types';
import { PLANNER_ACTOR } from './definitions/planner.actor';
import { PUBLISHER_ACTOR } from './definitions/publisher.actor';
import { RESOLVER_ACTOR } from './definitions/resolver.actor';
import { TRIAGE_ACTOR } from './definitions/triage.actor';

// The actors the code knows, an explicit list, never discovered: a new actor is its definition
// (definitions/<actor>.actor.ts), one line here, and its prompt. Every table of the actors is derived
// from it (actor-definitions.constants.ts). The order is the dashboard's (ACTOR_ORDER).
export const ACTOR_DEFINITIONS = [
  PLANNER_ACTOR,
  PUBLISHER_ACTOR,
  TRIAGE_ACTOR,
  RESOLVER_ACTOR,
] as const;

// The list defines every actor of actorTypeSchema: an actor it misses makes this `never`, and the
// module does not compile — what keeps the tables derived from it total.
export const EVERY_ACTOR_DEFINED: EveryActor<(typeof ACTOR_DEFINITIONS)[number]['type']> = true;

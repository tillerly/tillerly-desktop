import { ACTOR_SLOTS, PROJECT_ACTOR_TYPES } from '../../actors/actor-definitions.constants';
import type { ActorSlots, ProjectActorType } from '../../actors/actors.types';

// How often the scheduler looks for the automatic runs that are due.
export const SCHEDULER_MS = 30_000;

// The slots of each kind an actor's definition names: one, or one per enabled instance, numbered.
const SLOTS_OF_KIND: Record<ActorSlots, (instances: number) => number[]> = {
  one: () => [1],
  per_instance: (instances) => Array.from({ length: instances }, (_, index) => index + 1),
};

// The slots a run of a project fills: the triage has one, each enabled resolver is one.
export const SLOTS_OF = Object.fromEntries(
  PROJECT_ACTOR_TYPES.map((type) => [type, SLOTS_OF_KIND[ACTOR_SLOTS[type]]]),
) as Record<ProjectActorType, (instances: number) => number[]>;

// The loop's name: its @Interval's, first in each of its lines.
export const SCHEDULER = 'scheduler';

import type { ActorType } from './actors.types';

// The actor that runs as several instances; every other runs as one. A literal, so that the contracts
// import no actor's definition (D177): test/actors/actor-tables.spec.ts holds it equal to the one the
// definitions' list makes run per instance (ACTOR_DEFINITIONS, actor-definitions.constants.ts).
export const MULTI_INSTANCE_ACTOR: ActorType = 'resolver';

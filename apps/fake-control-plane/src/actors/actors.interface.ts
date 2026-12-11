import type { ActorType } from '@tillerly/contracts/actors/actors.types';

// An actor of a tenant (D104): what it is, and how many instances the tenant allows.
export interface FakeActor {
  id: string;
  type: ActorType;
  name: string;
  description: string;
  instances: number;
}

// The actors' state of a tenant: its actors, and how many tickets each member's own resolvers work at
// once (D58), by member id — 1 for a member who set none.
export interface ActorsState {
  actors: FakeActor[];
  resolverSlots: Map<string, number>;
}

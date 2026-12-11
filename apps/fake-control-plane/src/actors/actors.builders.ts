import type { ActorSlots, ActorView } from '@tillerly/contracts/actors/actors.types';
import type { TenantSeed } from '../world/world.interface';
import {
  ACTOR_SLOTS,
  DEFAULT_RESOLVER_SLOTS,
  EXAMPLE_ACTORS,
  EXAMPLE_RESOLVER_SLOTS,
} from './actors.constants';
import type { ActorsState, FakeActor } from './actors.interface';

// The actors of a tenant as the example starts them, and as the dashboard reads one for the member
// who asks.
export class ActorsBuilders {
  // How many of an actor run for a member, by how its slots are counted.
  private readonly slotsOf: Record<ActorSlots, (state: ActorsState, memberId: string) => number> = {
    one: () => 1,
    per_instance: (state, memberId) => state.resolverSlots.get(memberId) ?? DEFAULT_RESOLVER_SLOTS,
  };

  stateOf(seed: TenantSeed): ActorsState {
    return {
      actors: EXAMPLE_ACTORS.map((actor) => ({
        id: actor.id,
        type: actor.type,
        name: actor.name,
        description: actor.description,
        instances: actor.instances,
      })),
      resolverSlots: new Map(
        Array.from(EXAMPLE_RESOLVER_SLOTS).filter(([memberId]) =>
          seed.members.some((member) => member.id === memberId),
        ),
      ),
    };
  }

  // How many of it run for the member: their own resolvers, at most the tenant's instances; 1 else.
  viewOf(actor: FakeActor, state: ActorsState, memberId: string): ActorView {
    const own = this.slotsOf[ACTOR_SLOTS[actor.type]](state, memberId);
    return {
      id: actor.id,
      type: actor.type,
      name: actor.name,
      description: actor.description,
      instances: actor.instances,
      slots: Math.min(own, actor.instances),
    };
  }
}

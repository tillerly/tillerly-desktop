import type { ActorProfile, ActorRecord } from './actors.interface';
import type { ActorType } from './actors.types';
import type { ResolverSlotsChange } from '../settings/settings.interface';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';

// The actors, one of each type, the code's; and each organization's configuration of them (D45).
export abstract class ActorRepository {
  // Each actor with the organization's instances: the actor's own number when it set none.
  abstract list(tenant: TenantRef): Promise<ActorRecord[]>;

  abstract findById(tenant: TenantRef, id: string): Promise<ActorRecord | null>;

  // Joins the open transaction: writes the organization's instances of the actor, its configuration
  // made when it had none.
  abstract changeInstances(tenant: TenantRef, actorId: string, instances: number): Promise<void>;

  // The member's resolvers this lowering turns off with a session of theirs queued or running, in
  // order.
  abstract busySlotsTurnedOff(owner: OwnerRef, lowering: ResolverSlotsChange): Promise<number[]>;

  // Creates an actor once; its name and description follow the code.
  abstract ensure(type: ActorType, profile: ActorProfile): Promise<void>;
}

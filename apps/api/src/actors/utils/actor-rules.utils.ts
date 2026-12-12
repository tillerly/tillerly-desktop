import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { MULTI_INSTANCE_ACTOR } from '../actors.constants';
import { ResolversAboveMaximum, SingleInstanceActor } from '../actors.errors';
import type { ActorRecord, InstancesChange, SlotsChange } from '../actors.interface';
import type { SlotsChangeKind } from '../actors.types';
import { ResolverSlotsUtils } from './resolver-slots.utils';

// The rules of the actors' numbers: only the resolver runs as several (`instancesRefusal`,
// `instancesOf`); a member's own resolvers at most the organization's limit, the resolver alone
// (`slotsRefusal`, the table `slotRules`); what runs for a member (`slotsOf`); and whether a change
// lowers them (`changeOf`).
@Injectable()
export class ActorRulesUtils {
  constructor(private readonly resolverSlots: ResolverSlotsUtils) {}

  // A member's change of their resolvers: the first row that does not hold is the refusal.
  private readonly slotRules: readonly Rule<SlotsChange, DomainError>[] = [
    {
      holds: ({ actorType }) => actorType === MULTI_INSTANCE_ACTOR,
      refusal: ({ actorName }) => new SingleInstanceActor(actorName),
    },
    {
      holds: ({ slots, maximum }) => slots <= maximum,
      refusal: ({ maximum }) => new ResolversAboveMaximum(maximum),
    },
  ];

  // Only the resolver runs as several instances.
  instancesRefusal({ actorType, actorName, instances }: InstancesChange): DomainError | null {
    return actorType !== MULTI_INSTANCE_ACTOR && instances !== 1
      ? new SingleInstanceActor(actorName)
      : null;
  }

  slotsRefusal(change: SlotsChange): DomainError | null {
    return this.slotRules.find((rule) => !rule.holds(change))?.refusal(change) ?? null;
  }

  // How many instances the organization allows of an actor: its configured number for the resolver,
  // one for the others.
  instancesOf(actor: ActorRecord): number {
    return actor.type === MULTI_INSTANCE_ACTOR ? actor.instances : 1;
  }

  // How many run for a member, under the organization's number (ResolverSlotsUtils).
  slotsOf(actor: ActorRecord, own: number | null): number {
    return this.resolverSlots.slotsOf(this.instancesOf(actor), own);
  }

  // A member's change of their resolvers lowers them, or keeps or raises them.
  changeOf(current: number, next: number): SlotsChangeKind {
    return next < current ? 'lowered' : 'kept';
  }
}

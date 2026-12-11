import { Injectable } from '@nestjs/common';
import { ACTOR_NAMES } from '../../actors/actor-definitions.constants';
import { MULTI_INSTANCE_ACTOR } from '../../actors/actors.constants';
import type { SlotRef } from '../../actors/actors.interface';

@Injectable()
export class SlotNameUtils {
  // "Resolver 2" for a resolver, the actor's name for the others: they run as one.
  nameOf({ actorType, slot }: SlotRef): string {
    return actorType === MULTI_INSTANCE_ACTOR
      ? `${ACTOR_NAMES[actorType]} ${slot}`
      : ACTOR_NAMES[actorType];
  }
}

import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { ACTOR_PROFILES } from './actor-definitions.constants';
import type { ActorRecord } from './actors.interface';
import type { ActorRow } from './prisma/prisma-actor.types';
import type { ActorView } from './actors.types';

// An actor with the configuration of one organization (D45).
export const actorSelectOf = (tenantId: string) =>
  ({
    id: true,
    type: true,
    name: true,
    description: true,
    configurations: { where: { tenantId }, take: 1, select: { instances: true } },
  }) satisfies Prisma.ActorSelect;

@Injectable()
export class ActorMapper {
  // An organization that set nothing runs the actor's own number of instances.
  toRecord({ configurations, ...row }: ActorRow): ActorRecord {
    return {
      id: row.id,
      type: row.type,
      name: row.name,
      description: row.description,
      instances: configurations[0]?.instances ?? ACTOR_PROFILES[row.type].instances,
    };
  }

  toView(actor: ActorRecord, instances: number, slots: number): ActorView {
    return {
      id: actor.id,
      type: actor.type,
      name: actor.name,
      description: actor.description,
      instances,
      slots,
    };
  }
}

import type { Prisma } from '../../generated/prisma/client';
import type { actorSelectOf } from '../actor.mapper';

export type ActorRow = Prisma.ActorGetPayload<{ select: ReturnType<typeof actorSelectOf> }>;

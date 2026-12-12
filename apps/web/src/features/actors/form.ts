import type {
  UpdateActorConfigurationBody,
  UpdateResolverSlotsBody,
} from '@tillerly/contracts/actors/actors.types';
import {
  updateActorConfigurationBodySchema,
  updateResolverSlotsBodySchema,
} from '@tillerly/contracts/actors/actors.validators';

// What the actors' rows send: the member's tickets at once and the organization's limit, at least
// one each, and the resolvers a lowering turns off, for the confirmation that names them.
//
// A member works at least one ticket at once, and the organization's limit is at least one.
export const MIN_SLOTS = 1;

export const instancesBody = (instances: number): UpdateActorConfigurationBody =>
  updateActorConfigurationBodySchema.parse({ instances });

export const slotsBody = (slots: number): UpdateResolverSlotsBody =>
  updateResolverSlotsBodySchema.parse({ slots });

// Fewer resolvers than now: the ones turned off, for the confirmation that names them.
export interface ResolverLowering {
  count: number;
  first: number;
  last: number;
  stopped: number;
}

export const resolverLoweringOf = (current: number, next: number): ResolverLowering | null =>
  next >= current ? null : { count: next, first: next + 1, last: current, stopped: current - next };

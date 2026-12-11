import { z } from 'zod';
import { idParamSchema } from '../common/common.validators';
import { MAX_RESOLVERS } from '@tillerly/runner/protocol/actors/actors.constants';

export const actorTypeSchema = z.enum(['triage', 'resolver', 'planner', 'publisher']);

// The actors a project schedules. The planner and the publisher work on plans instead.
export const projectActorTypeSchema = z.enum(['triage', 'resolver']);

// How many instances of an actor the organization allows: for the resolvers, the most tickets a member
// works at once (D72).
export const updateActorConfigurationBodySchema = z.object({
  instances: z.number().int().min(1).max(MAX_RESOLVERS),
});

// How many tickets the member's own resolvers work at once (D58), at most the organization's number.
export const updateResolverSlotsBodySchema = z.object({
  slots: z.number().int().min(1).max(MAX_RESOLVERS),
});

export const actorIdParamSchema = idParamSchema;

// An actor as the dashboard sees it: what it is, and how many of it run.
export const actorViewSchema = z.object({
  id: z.string(),
  type: actorTypeSchema,
  name: z.string(),
  description: z.string(),
  // How many instances the organization allows: for the resolvers, the most tickets a member works at
  // once (D72); 1 for the others.
  instances: z.number(),
  // How many of it run for the member who asks: their own resolvers, the tickets they work at once
  // (D58), at most instances; 1 for the others.
  slots: z.number(),
});

// The list GET /api/actors answers.
export const actorViewsSchema = z.array(actorViewSchema);

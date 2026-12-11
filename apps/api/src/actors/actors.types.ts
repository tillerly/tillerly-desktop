import type { z } from 'zod';
import type {
  actorTypeSchema,
  projectActorTypeSchema,
  updateActorConfigurationBodySchema,
  updateResolverSlotsBodySchema,
  actorViewSchema,
} from './actors.validators';

export type ActorType = z.infer<typeof actorTypeSchema>;

export type ProjectActorType = z.infer<typeof projectActorTypeSchema>;

export type UpdateActorConfigurationBody = z.infer<typeof updateActorConfigurationBodySchema>;

export type UpdateResolverSlotsBody = z.infer<typeof updateResolverSlotsBodySchema>;

// What a change of a member's resolvers does: lowers them (refused while one turned off is busy), or
// keeps or raises them.
export type SlotsChangeKind = 'lowered' | 'kept';

// What the sessions of an actor work on: a project (the triage, the resolvers) or a plan (the planner,
// the publisher). An actor of projectActorTypeSchema works on a project, every other on a plan: its
// definition does not compile otherwise (ActorDefinition.worksOn).
export type ActorWorkSubject = 'project' | 'plan';

// The slots an actor fills: one (the triage, a plan's planner and publisher), or one per instance
// (the resolvers, numbered). A slot of the second kind is a resolver, and a ticket moves with it.
export type ActorSlots = 'one' | 'per_instance';

// What of the Runner's own MCP server an actor's sessions are granted: none of its worktree's tools —
// only ask_permission, which every session has (D154) —, or every tool of it (RUNNER_GRANTS,
// runs/planning).
export type RunnerAccess = 'none' | 'every_tool';

// What a session of an actor works on, as runs/planning prepares it (SessionReadinessService keeps
// one target per key): a project's errors (the triage), a project's tickets (a resolver), a turn of a
// plan's conversation (the planner), a plan's publication (the publisher).
export type ProjectSessionKey = 'project_errors' | 'project_tickets';
export type PlanSessionKey = 'plan_turn' | 'plan_publication';
export type SessionTargetKey = ProjectSessionKey | PlanSessionKey;

// The Step of a Builder ticket an actor's sessions move (BuilderFlowUtils keeps its reactions per
// key): the plan, the publication, the resolution; none for the triage, which is on no ticket of the
// Builder.
export type ActorBuilderStep = 'plan' | 'publish' | 'resolve' | 'none';

// Proves a list of actors total: true when it defines every actor of actorTypeSchema, never when it
// misses one, so that EVERY_ACTOR_DEFINED (actor-definitions.ts) does not compile.
export type EveryActor<Listed extends ActorType> = [Exclude<ActorType, Listed>] extends [never]
  ? true
  : never;

export type ActorView = z.infer<typeof actorViewSchema>;

import type { ConnectorRole, RoleAccess } from '../connectors/integrations/integrations.types';
import type { ActorPolicy } from '../harnesses/harnesses.types';
import type {
  ActorBuilderStep,
  ActorSlots,
  ActorType,
  PlanSessionKey,
  ProjectActorType,
  ProjectSessionKey,
  RunnerAccess,
} from './actors.types';

// An agent as the code states it (its definition's profile, ACTOR_PROFILES).
export interface ActorProfile {
  name: string;
  description: string;
  // How many instances it starts with; the member changes the resolvers'.
  instances: number;
  timeoutMinutes: number;
  // What it may do, but for the MCP servers its sessions are given.
  policy: ActorPolicy;
}

// Everything the code knows of one actor, in its own file (definitions/<actor>.actor.ts) and one line
// of the explicit list ACTOR_DEFINITIONS (actor-definitions.ts): every table of the actors is derived
// from the list (actor-definitions.constants.ts). What another module does for an actor — the target of its
// sessions, the Steps of the Builder it moves — the definition names by a key, and that module keeps
// its behaviour in a table by the key: the actors import neither runs/ nor builder/ nor mcp/.
export interface ActorDefinition<Type extends ActorType = ActorType> {
  type: Type;
  // What it is: its name — and its slots' —, its description, the instances it starts with, its
  // timeout and its policy.
  profile: ActorProfile;
  // What its sessions work on: a project for an actor of projectActorTypeSchema, else a plan.
  worksOn: Type extends ProjectActorType ? 'project' : 'plan';
  // One slot, or one per instance (the resolvers): MULTI_INSTANCE_ACTOR is the actor of the second.
  slots: ActorSlots;
  // What it may do in each role of the projects it works on: read, or read and write.
  roleAccess: RoleAccess;
  // The roles a session on a project cannot start without.
  requiredRoles: readonly ConnectorRole[];
  // Its sessions read the code host, through this service: its credential must hold.
  readsCodeHost: boolean;
  // The tools of the workflow MCP server it is allowed, by name: the ones its registrar in
  // mcp/tools/<actor>.tools.ts puts on its server.
  workflowTools: readonly string[];
  // What of the Runner's own MCP server it is granted.
  runnerAccess: RunnerAccess;
  // What its sessions work on, as runs/planning prepares them.
  sessionTarget: Type extends ProjectActorType ? ProjectSessionKey : PlanSessionKey;
  // The Step of a Builder ticket its sessions move.
  builderStep: ActorBuilderStep;
  // Its prompt: apps/api/prompts/<prompt>/, its core.md and its instructions.md.
  prompt: string;
}

// An actor as the repository reads it: its row, and the organization's instances (its own number
// when the organization set none).
export interface ActorRecord {
  id: string;
  type: ActorType;
  name: string;
  description: string;
  instances: number;
}

// One slot of an actor: the triage, resolver 1 … resolver N.
export interface SlotRef {
  actorType: ActorType;
  slot: number;
}

// What the single-instance rule reads of a configuration change.
export interface InstancesChange {
  actorType: ActorType;
  actorName: string;
  instances: number;
}

// What the rules of a member's change of their resolvers read: the actor, the number asked, and the
// organization's maximum.
export interface SlotsChange {
  actorType: ActorType;
  actorName: string;
  slots: number;
  maximum: number;
}

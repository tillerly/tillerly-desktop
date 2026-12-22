import type { ConnectorRole, RoleAccess } from '../connectors/integrations/integrations.types';
import { ACTOR_DEFINITIONS } from './actor-definitions';
import type { ActorProfile } from './actors.interface';
import type {
  ActorBuilderStep,
  ActorSlots,
  ActorType,
  ProjectActorType,
  RunnerAccess,
  SessionTargetKey,
} from './actors.types';

// Every table below is derived from the actors' definitions (ACTOR_DEFINITIONS): what an actor is
// and may do is said once, in its own file. Each Record is built from the list, which the compiler
// proves total (EVERY_ACTOR_DEFINED): the casts say what the list proves. The tables are pinned by
// test/actors/actor-tables.spec.ts. They are the server's: no contract imports them, so that the
// actors' definitions — their policies, their tools, their prompts — stay out of @tillerly/contracts
// (D177); what the dashboard reads of the actors is in actors.constants.ts.

// The order of the actors on the dashboard: the list's.
export const ACTOR_ORDER: readonly ActorType[] = ACTOR_DEFINITIONS.map(({ type }) => type);

// The actors a project schedules. The planner and the publisher work on plans instead.
export const PROJECT_ACTOR_TYPES: readonly ProjectActorType[] = ACTOR_DEFINITIONS.flatMap(
  (definition) => (definition.worksOn === 'project' ? [definition.type] : []),
);

// The name of an actor, and of each of its slots: the resolvers are numbered.
export const ACTOR_NAMES = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, profile }) => [type, profile.name]),
) as Record<ActorType, string>;

// The slots each actor fills: one, or one per instance.
export const ACTOR_SLOTS = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, slots }) => [type, slots]),
) as Record<ActorType, ActorSlots>;

// What each agent may do in each role of the projects it works on: the tools it gets are the
// integration's of the connector the project chose for the role, read or read and write
// (connectors/integrations). A role it is not given, it never reaches: the planner never writes.
export const ROLE_ACCESS = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, roleAccess }) => [type, roleAccess]),
) as Record<ActorType, RoleAccess>;

// The roles a session on a project cannot start without: the triage reads logs and files tickets,
// a resolver works on tickets.
export const REQUIRED_ROLES = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, requiredRoles }) => [type, requiredRoles]),
) as Record<ActorType, readonly ConnectorRole[]>;

// The actors whose sessions read the code host, through this service: its credential must hold.
export const CODE_HOST_ACTORS: readonly ActorType[] = ACTOR_DEFINITIONS.filter(
  ({ readsCodeHost }) => readsCodeHost,
).map(({ type }) => type);

// The tools of the workflow MCP server each actor is allowed, by name.
export const WORKFLOW_TOOLS = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, workflowTools }) => [type, workflowTools]),
) as Record<ActorType, readonly string[]>;

// What of the Runner's own MCP server each actor is granted (RUNNER_GRANTS, runs/planning).
export const RUNNER_ACCESS = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, runnerAccess }) => [type, runnerAccess]),
) as Record<ActorType, RunnerAccess>;

// What the sessions of each actor work on, by the key runs/planning keeps a target under.
export const SESSION_TARGET_OF = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, sessionTarget }) => [type, sessionTarget]),
) as Record<ActorType, SessionTargetKey>;

// The Step of a Builder ticket the sessions of each actor move (BuilderFlowUtils).
export const BUILDER_STEP_OF = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, builderStep }) => [type, builderStep]),
) as Record<ActorType, ActorBuilderStep>;

// The prompt of each actor: its folder in apps/api/prompts (core.md and instructions.md).
export const ACTOR_PROMPTS = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, prompt }) => [type, prompt]),
) as Record<ActorType, string>;

// What each agent is, the code's alone: its name, its description, how many instances it starts
// with, how long a session may run, and what it may do beyond the MCP servers of its session — the
// workflow tools (WORKFLOW_TOOLS) and its projects' connectors (ROLE_ACCESS) — in no harness's words:
// each harness adapter writes the policy in its own. Its prompt is its folder in apps/api/prompts.
// Only the number of resolvers is the member's (actors_configurations.instances).
export const ACTOR_PROFILES = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, profile }) => [type, profile]),
) as Record<ActorType, ActorProfile>;

// Whether each actor's sessions run in a sandbox: one that runs a command — its shell's, or git's to
// read the history — does; one that runs none (the triage, the publisher) has none, and its page says
// nothing of one (D133).
export const ACTOR_SANDBOXED = Object.fromEntries(
  ACTOR_DEFINITIONS.map(({ type, profile: { policy } }) => [
    type,
    policy.shell !== 'none' || policy.git.access !== 'none',
  ]),
) as Record<ActorType, boolean>;

import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';
import type { MemberGrants } from '@tillerly/runner/protocol/policies/policies.types';
import type { SessionPolicyGrants } from '../../policies/policies.interface';
import type { ActorType } from '../../actors/actors.types';
import type { RunConnectors } from '../../connectors/connectors.interface';
import type { HarnessGuarantees } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import type { HarnessReadiness } from '../../harnesses/harnesses.interface';
import type { ActorPolicy } from '../../harnesses/harnesses.types';
import type { AgentPolicy } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { PlanMessageRole, PlanTicketType } from '../../plans/plans.types';
import type { ProjectConnection, ProjectRecord } from '../../projects/projects.interface';
import type { CheckoutRequest } from '@tillerly/runner/protocol/projects/projects.types';
import type { ProjectCheckoutKind } from '../../projects/projects.types';
import type { PlannedJob, RenderedPrompt } from '@tillerly/runner/protocol/runs/runs.interface';
import type { RunBlockedCode, TargetTicket } from '../runs.types';
import type { RunnerWait } from '../../runners/runners.interface';
import type { PlannableRun, RunPrompt } from '../runs.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { TargetOrBlocked } from './planning.types';

// The preparation of a queued run: whether it can start, what it works on, and the job it becomes.

// What the dispatch holds of a ready run: what it records itself, and the job it hands the Runner.
export interface RunPlan {
  resolverCount: number;
  // The human messages of a plan this planner turn answers.
  planMessageIds: string[];
  // What a resolver session is for: "implements ACME-1", "answers the review of ACME-1".
  targetNote: string | null;
  // The version of the harness its Runner last reported, which the run records (D133).
  harnessVersion: string | null;
  // The prompt it runs, which the run records: its owner's active version or the Default
  // instructions, at this preparation; a resumed planner turn, the prompt its conversation started
  // with.
  prompt: RunPrompt;
  // The planner's conversation of the plan this turn is on, and whether it starts it; null for every
  // other actor.
  planConversation: PlanConversationTurn | null;
  job: PlannedJob;
}

// The template a session's prompt is rendered from: its actor's Core instructions, then its owner's
// active version of the actor or the Default instructions (EffectivePromptUtils), the harness's words
// filled in; and what of it the run records.
export interface PromptTemplate {
  text: string;
  prompt: RunPrompt;
}

// A planner turn's conversation: the plan's, and whether the turn starts it — its first turn, or the
// first after the harness lost it or the plan was reassigned — rather than resuming it.
export interface PlanConversationTurn {
  planId: string;
  starts: boolean;
}

// What a planner turn records of its prompt — for a resumed turn, the prompt its conversation started
// with —, and its conversation.
export interface PlannerTurnPrompt {
  prompt: RunPrompt;
  planConversation: PlanConversationTurn;
}

export interface Blocked {
  ok: false;
  reason: string;
  // Why it waits, as RunBlocked counts it (D150).
  code: RunBlockedCode;
  // The run has nothing left to do: it is dropped instead of waiting.
  cancel: boolean;
}

export interface Target {
  // What the run works on: the Runner's checkout finds where.
  workspace: CheckoutRequest;
  prompt: RenderedPrompt;
  planMessageIds?: string[];
  resumeSessionId?: string;
  targetNote?: string;
  // What of its prompt the run records (RunPlan.prompt).
  promptRecord: RunPrompt;
  // A planner turn's conversation; none for every other actor.
  planConversation?: PlanConversationTurn;
  // The connectors of the projects it works on, by role: its MCP servers and tools come from them.
  connections: readonly ProjectConnection[];
  // The code hosts of the projects it works on, by their connectors' keys: an actor that reads
  // the code host needs their credentials ready.
  codeHosts: readonly string[];
  // What its ticket needs beyond them: connectors that must be ready, and the tools they grant —
  // none for a session on no ticket.
  extraConnectorKeys: readonly string[];
  extraGrants: readonly ServerGrant[];
}

// What a session works on, by the key its actor's definition names (SessionReadinessService keeps
// one per SessionTargetKey): its target, or what blocks it.
export interface SessionTarget {
  of(run: PlannableRun, template: PromptTemplate): Promise<TargetOrBlocked>;
}

// What the preparation of a run reads, each read once, and only when a row of the table asks for it:
// a run blocked by its owner reads no harness, and one whose Runner is away resolves no connector.
export interface PreparationFacts {
  run: PlannableRun;
  // The team rule lets its member run sessions (D51): in a team of the organization, or in their
  // own tenant, which has none.
  teamRuleHolds: () => Promise<boolean>;
  // What it works on, or what blocks it.
  target: () => Promise<TargetOrBlocked>;
  // The same, once the rows before the target's held.
  readyTarget: () => Promise<Target>;
  // Why its owner's Runner cannot be handed a job; null when it can (D55).
  waiting: () => Promise<RunnerWait | null>;
  harness: () => Promise<HarnessReadiness>;
  connectors: () => Promise<RunConnectors>;
  // What its member's Policy gives its agent (D153): tools, which join its policy and its connectors,
  // and the rest, which the job carries.
  memberPolicy: () => Promise<SessionPolicyGrants>;
  policy: () => Promise<AgentPolicy>;
  // What of the policy the harness cannot guarantee; null when it guarantees it all.
  policyRefusal: () => Promise<string | null>;
}

// A row of the preparation's table: what blocks the run, or null when the row holds.
export interface PreparationRule {
  blockerOf: (facts: PreparationFacts) => Promise<Blocked | null>;
}

// A run nothing blocks: what it works on, what it runs with, and what it may do.
export interface ReadySession {
  target: Target;
  common: RunCommon;
  policy: AgentPolicy;
  // What its member's Policy gives it beyond its policy's tools (D153), for the job.
  memberGrants: MemberGrants;
}

// The connectors of a session's projects, and the agent whose access to each role decides its tools.
export interface SessionToolsInput {
  actorType: ActorType;
  connections: readonly ProjectConnection[];
  // The connectors of the code hosts of the projects: the actors that read them need their
  // credentials.
  codeHostKeys: readonly string[];
}

// The connectors a session must have ready, and the tools of their MCP servers it is granted.
export interface SessionTools {
  connectorKeys: readonly string[];
  grants: readonly ServerGrant[];
}

// The tools of one MCP server a session may call, by the connector's key: a list — no session is
// granted every tool of a server by the code —, or null for every tool of a custom MCP server its
// member's Policy names so (D153).
export interface ServerGrant {
  server: string;
  tools: readonly string[] | null;
}

// What every run needs, whatever it works on: a ready harness, a model, its connectors.
export interface RunCommon {
  harness: HarnessReadiness;
  model: string;
  connectors: RunConnectors;
}

// The session whose window is read: whose it is, its actor, its project, and when it is prepared.
export interface SessionWindowInput {
  owner: OwnerRef;
  actorId: string;
  projectId: string;
  now: Date;
}

// The project a session reads the errors of: since when its last successful triage read them, and
// how far back its member lets a triage read, at most (D60).
export interface TriageWindowInput {
  lastStart: Date | null;
  maxHours: number;
  now: Date;
}

// A message of a plan's conversation, as a planner's prompt reads it.
export interface PlannerMessage {
  role: PlanMessageRole;
  content: string;
}

export interface PlannerVariablesInput {
  template: string;
  variables: Record<string, string | number>;
  // The messages already answered, when the conversation must start again.
  transcript: PlannerMessage[];
  // The messages no turn has read yet: the human's, and the dashboard's notices of a change of the
  // plan.
  pending: PlannerMessage[];
  resuming: boolean;
}

export interface PlannerRepository {
  name: string;
  // Where the planner reads it: the placeholder of its path, which the Runner fills.
  path: string;
  codeHostRepo: string | null;
  // The tracker's project its tickets go to; null when it has no Tickets connector.
  ticketProjectKey: string | null;
  // The pages of its Documentation: the index of its ADRs and its domain model; null for none.
  adrLocation: string | null;
  domainLocation: string | null;
}

// The pages a repository's Documentation names, as a session on it is told: each null for none.
export interface DocumentationPages {
  adrLocation: string | null;
  domainLocation: string | null;
}

// What whose a session is reads, before anything of it is prepared.
export interface RunOwnerFacts {
  run: PlannableRun;
  // The team rule lets its member run sessions (D51): in a team of the organization, or in their
  // own tenant, which has none.
  teamRuleHolds: boolean;
}

// What the project rules of a run read.
export interface ProjectTargetFacts {
  run: PlannableRun;
  project: ProjectRecord;
  instances: number;
}

// What a session on a project does, by its ProjectSessionKey: on its errors the triage reads, on its
// tickets a resolver holds them.
export interface ProjectSessionKind {
  ticket: (run: PlannableRun) => Promise<TargetTicket | null>;
  // The {{triageWindow}} of its prompt: the errors a triage reads; none for a resolver.
  window: (input: SessionWindowInput) => Promise<string>;
  // The working area it needs: the repository, and for a resolver its worktrees folder beside it.
  checkout: ProjectCheckoutKind;
}

// A resolver session, and how the kind of a ticket it holds is read: the one it was planned as.
export interface ResolverTicketInput {
  run: PlannableRun;
  plannedTypeOf: (key: string) => Promise<PlanTicketType>;
}

// A source of the ticket a resolver session is for, in the order they are tried.
export interface TicketSource {
  applies: (run: PlannableRun) => boolean;
  target: (input: ResolverTicketInput) => Promise<TargetTicket | null>;
}

// What the plan of a run is made of, once nothing blocks it.
export interface RunPlanInput extends ReadySession {
  run: PlannableRun;
  // Whose work it is, as the person's Runner names it (D175).
  tenant: WorkTenant;
}

// What a session's policy is made of: its actor's, and the MCP servers it is granted, those of them
// it reaches named as its harness knows them.
export interface SessionPolicyInput {
  actor: ActorPolicy;
  grants: readonly ServerGrant[];
  harnessNames: Readonly<Record<string, string | null>>;
}

// Whether the harness of a session can guarantee its policy.
export interface PolicySupportInput {
  policy: AgentPolicy;
  guarantees: HarnessGuarantees;
  harnessKey: string;
  actorName: string;
}

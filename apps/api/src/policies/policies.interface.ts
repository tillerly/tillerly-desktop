import type {
  MemberGrants,
  PolicyDestination,
} from '@tillerly/runner/protocol/policies/policies.types';
import type { ActorType } from '../actors/actors.types';
import type { ConnectorRole, ToolAccess } from '../connectors/integrations/integrations.types';
import type { DeniedToolFact, RefusedHostFact } from '../runs/refusals/refusals.interface';
import type { PolicyRuleKind } from './policies.types';
import type { ConnectorView } from '../connectors/connectors.types';

// One way the code gives an agent tools on a connector's MCP server: a role it is given, at its
// access, filled by one of the member's connectors, and the tools the integration gives on the server.
export interface CodeRoleFact {
  role: ConnectorRole;
  access: ToolAccess;
  filler: ConnectorView;
  server: string;
  tools: readonly string[];
}

// A tool a harness denied an agent's sessions, read on the member's connector whose server it is on:
// its name on that server, and what the sessions said of it.
export interface MatchedToolRefusal {
  connector: ConnectorView;
  tool: string;
  runs: number;
  lastAt: string;
  lastRunId: string;
}

// What a tool's denials are matched on: the tools denied, the member's connectors, and what their
// Policy already gives the agent.
export interface ToolRefusalFacts {
  denied: readonly DeniedToolFact[];
  connectors: readonly ConnectorView[];
  policy: SessionPolicyGrants;
}

// What a host's refusals are kept on: the hosts refused, and what the Policy already gives the agent.
export interface HostRefusalFacts {
  refused: readonly RefusedHostFact[];
  policy: SessionPolicyGrants;
}

// A rule as the repository writes it: its target in one column, a tool's connector beside it.
export interface NewPolicyRule {
  kind: PolicyRuleKind;
  target: string;
  connectorId: string | null;
  agents: readonly ActorType[];
}

export interface NewCommandSecret {
  variable: string;
  command: string;
  agents: readonly ActorType[];
}

// The tools of one of the member's connectors their rules give an agent, by the connector's key:
// null for every tool of a custom server.
export interface PolicyToolGrant {
  server: string;
  tools: string[] | null;
}

// What an agent's session gets of its member's Policy (D153): the tools, which join its policy's
// grants and its connectors, and the rest, which the job carries to the Runner.
// What the fixed limits read of where the Policy is checked: the API's port, and the prefixes of the
// variables every harness reads its own settings from (D225).
export interface StandingLimits {
  apiPort: number;
  harnessPrefixes: readonly string[];
}

export interface SessionPolicyGrants {
  tools: PolicyToolGrant[];
  grants: MemberGrants;
}

// A rule's facts the code's fixed limits are checked on, before it is written.
export interface PolicyLimitFacts {
  // The first agent that runs no command, of a rule that asks its agents to run something (a command,
  // a destination, a command secret); null: none.
  silentAgent: ActorType | null;
  // The program a command runs when NEVER_OUTSIDE_THE_SANDBOX names it; null: another, or none.
  forbiddenProgram: string | null;
  destination: PolicyDestination | null;
  // The port this API listens on: never a destination on the loopback.
  apiPort: number;
  // Every tool of a connector the code integrates in a role.
  allToolsOfIntegrated: boolean;
  // A command secret's variable when RESERVED_VARIABLE names it; null: another, or none.
  reservedVariable: string | null;
  // The capacity of the line's kind when the Policy already holds that many; null: room left.
  full: PolicyCapacity | null;
}

// How many lines of a kind a Policy may hold, and how the refusal names them.
export interface PolicyCapacity {
  what: string;
  most: number;
}

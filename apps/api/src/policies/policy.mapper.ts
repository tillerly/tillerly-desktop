import { Injectable } from '@nestjs/common';
import type { PolicyDestination } from '@tillerly/runner/protocol/policies/policies.types';
import { NEVER_OUTSIDE_THE_SANDBOX_BY_KIND } from '@tillerly/runner/protocol/policies/policies.constants';
import { programKindSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import type { ActorType } from '../actors/actors.types';
import { assertFound } from '../common/assert';
import type { Prisma } from '../generated/prisma/client';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { ConnectorTools } from '../connectors/probes/probes.interface';
import type { RefusedHostFact } from '../runs/refusals/refusals.interface';
import { ALL_TOOLS, POLICY_REFUSALS_MAX } from './policies.constants';
import { PolicyRuleNotFound } from './policies.errors';
import type {
  MatchedToolRefusal,
  NewCommandSecret,
  NewPolicyRule,
  PolicyToolGrant,
  SessionPolicyGrants,
} from './policies.interface';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  PolicyRefusalView,
  PolicyRuleKind,
  PolicyRuleView,
  AgentGrantsView,
  CommandSecretView,
  ConnectorToolsView,
  HostRefusalView,
  PolicyConnectorView,
  NoLongerAllowedView,
  PolicyRefusalsView,
  PolicyView,
  ToolRefusalView,
} from './policies.types';
import type { CommandSecretRow, PolicyRuleRow } from './prisma/prisma-policy.types';
import type { ConnectorView } from '../connectors/connectors.types';

// The Policy's mapper (D153): the selects of `policy_rules` and `command_secrets`, a rule as one
// row and back, the bodies of the page's writes as rows, the views of `/api/policies` — the
// Policy, a connector's tools, the refusals —, and what one agent's sessions get of the member's
// Policy (`toSessionGrants`).
export const policyRuleSelect = {
  id: true,
  kind: true,
  target: true,
  agents: true,
  createdAt: true,
  connector: { select: { id: true, key: true, name: true } },
} satisfies Prisma.PolicyRuleSelect;

export const commandSecretSelect = {
  id: true,
  variable: true,
  command: true,
  agents: true,
  createdAt: true,
} satisfies Prisma.CommandSecretSelect;

// A row of policy_rules ↔ the rule the dashboard and a session read, by its kind; a target of one
// column, `host:port` for a destination.
@Injectable()
export class PolicyMapper {
  private readonly views: Record<PolicyRuleKind, (row: PolicyRuleRow) => PolicyRuleView> = {
    command: (row) => ({
      id: row.id,
      kind: 'command',
      command: row.target,
      agents: row.agents,
      createdAt: row.createdAt.toISOString(),
    }),
    tool: (row) => ({
      id: row.id,
      kind: 'tool',
      connector: this.connectorOf(row),
      tool: row.target,
      agents: row.agents,
      createdAt: row.createdAt.toISOString(),
    }),
    destination: (row) => {
      const destination = this.destinationOf(row.target);
      return {
        id: row.id,
        kind: 'destination',
        host: destination.host,
        port: destination.port,
        agents: row.agents,
        createdAt: row.createdAt.toISOString(),
      };
    },
  };

  toRuleView(row: PolicyRuleRow): PolicyRuleView {
    return this.views[row.kind](row);
  }

  toCommandSecretView(row: CommandSecretRow): CommandSecretView {
    return {
      id: row.id,
      variable: row.variable,
      command: row.command,
      agents: row.agents,
      createdAt: row.createdAt.toISOString(),
    };
  }

  // The body of POST /api/policies/command-secrets as its row: the command, never a value.
  toNewCommandSecret(body: AddCommandSecretBody): NewCommandSecret {
    return { variable: body.variable, command: body.command, agents: body.agents };
  }

  // The body of POST /api/policies/rules as its row: its target in one column.
  toNewRule(body: AddPolicyRuleBody): NewPolicyRule {
    switch (body.kind) {
      case 'command':
        return { kind: 'command', target: body.command, connectorId: null, agents: body.agents };
      case 'tool':
        return {
          kind: 'tool',
          target: body.tool,
          connectorId: body.connectorId,
          agents: body.agents,
        };
      case 'destination':
        return {
          kind: 'destination',
          target: `${body.host}:${body.port}`,
          connectorId: null,
          agents: body.agents,
        };
      default: {
        const unknownKind: never = body;
        return unknownKind;
      }
    }
  }

  // GET /api/policies: the member's rules and command secrets, the code's fixed limit on commands, and
  // what the code gives each agent before any rule (CodeGrantsUtils).
  toView(
    rules: PolicyRuleView[],
    commandSecrets: CommandSecretView[],
    agents: AgentGrantsView[],
    noLongerAllowed: NoLongerAllowedView[],
  ): PolicyView {
    return {
      rules,
      commandSecrets,
      neverOutsideTheSandbox: programKindSchema.options.map((kind) => ({
        kind,
        programs: Array.from(NEVER_OUTSIDE_THE_SANDBOX_BY_KIND[kind]),
      })),
      agents,
      noLongerAllowed,
    };
  }

  // GET /api/policies/connectors/:id/tools (D155): a connector's tools as they were read, and whether a
  // rule may give every tool of it (PolicyLimitsUtils.allToolsAllowed).
  toConnectorToolsView(
    connector: ConnectorView,
    tools: ConnectorTools,
    allToolsAllowed: boolean,
  ): ConnectorToolsView {
    return {
      connector: this.toPolicyConnector(connector),
      tools: tools.tools,
      source: tools.source,
      miss: tools.miss,
      message: tools.message,
      allToolsAllowed,
    };
  }

  // GET /api/policies/refusals (D155): the tools and the hosts together, the newest first, at most
  // POLICY_REFUSALS_MAX.
  toRefusalsView(
    agent: ActorType,
    since: Date,
    tools: readonly MatchedToolRefusal[],
    hosts: readonly RefusedHostFact[],
  ): PolicyRefusalsView {
    const refusals: PolicyRefusalView[] = tools
      .map((tool): PolicyRefusalView => this.toToolRefusal(tool))
      .concat(hosts.map((host) => this.toHostRefusal(host)));
    return {
      agent,
      since: since.toISOString(),
      refusals: refusals
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt))
        .slice(0, POLICY_REFUSALS_MAX),
    };
  }

  toPolicyConnector(connector: ConnectorView): PolicyConnectorView {
    return { id: connector.id, key: connector.key, name: connector.name };
  }

  // What one agent's sessions get of the member's Policy: each kind of its rules where it goes — the
  // tools beside its policy's, the rest in the job.
  toSessionGrants(rules: PolicyRuleRow[], secrets: CommandSecretRow[]): SessionPolicyGrants {
    const byKind: Record<PolicyRuleKind, PolicyRuleRow[]> = {
      command: [],
      tool: [],
      destination: [],
    };
    rules.forEach((rule) => byKind[rule.kind].push(rule));
    return {
      tools: byKind.tool.map((rule) => this.toolGrantOf(rule)),
      grants: {
        commands: byKind.command.map((rule) => rule.target),
        destinations: byKind.destination.map((rule) => this.destinationOf(rule.target)),
        secrets: secrets.map((secret) => ({ variable: secret.variable, command: secret.command })),
      },
    };
  }

  private toToolRefusal(refusal: MatchedToolRefusal): ToolRefusalView {
    return {
      kind: 'tool',
      connector: this.toPolicyConnector(refusal.connector),
      tool: refusal.tool,
      runs: refusal.runs,
      lastAt: refusal.lastAt,
      lastRunId: refusal.lastRunId,
    };
  }

  private toHostRefusal(refusal: RefusedHostFact): HostRefusalView {
    return {
      kind: 'destination',
      host: refusal.host,
      port: refusal.port,
      runs: refusal.runs,
      lastAt: refusal.lastAt,
      lastRunId: refusal.lastRunId,
    };
  }

  private toolGrantOf(rule: PolicyRuleRow): PolicyToolGrant {
    return {
      server: this.connectorOf(rule).key,
      tools: rule.target === ALL_TOOLS ? null : [rule.target],
    };
  }

  // A member's rule as the row of policy_rules it is written as.
  toRuleData(owner: OwnerRef, rule: NewPolicyRule): Prisma.PolicyRuleUncheckedCreateInput {
    return {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      kind: rule.kind,
      target: rule.target,
      connectorId: rule.connectorId,
      agents: Array.from(rule.agents),
    };
  }

  // A tool's rule names its connector (policy_rules_tool_has_connector).
  private connectorOf(row: PolicyRuleRow): PolicyConnectorView {
    const connector = assertFound(row.connector, () => new PolicyRuleNotFound(row.id));
    return { id: connector.id, key: connector.key, name: connector.name };
  }

  // `host:port`, as toNewRule wrote it: the port after the last colon.
  private destinationOf(target: string): PolicyDestination {
    const colon = target.lastIndexOf(':');
    return { host: target.slice(0, colon), port: Number(target.slice(colon + 1)) };
  }
}

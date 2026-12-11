import { Injectable } from '@nestjs/common';
import { RUNNER_SERVER, WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';
import {
  ROLE_ACCESS,
  RUNNER_ACCESS,
  WORKFLOW_TOOLS,
} from '../../actors/actor-definitions.constants';
import type { ActorType } from '../../actors/actors.types';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { ConnectorRole, ToolAccess } from '../../connectors/integrations/integrations.types';
import { connectorRoleSchema } from '../../connectors/integrations/integrations.validators';
import { IntegrationsUtils } from '../../connectors/integrations/utils/integrations.utils';
import { RUNNER_TOOLS_OF } from '../policies.constants';
import type { CodeRoleFact } from '../policies.interface';
import { PolicyLimitsUtils } from './policy-limits.utils';
import type { ConnectorView } from '../../connectors/connectors.types';
import type {
  AgentGrantsView,
  AgentRoleView,
  CodeRoleView,
  CodeServerView,
  PolicyConnectorView,
} from '../policies.types';

// What the code gives an agent before any rule (D155), by MCP server: the workflow server's
// tools, the Runner's when its access gives any, and, for each role it is given, the tools of the
// integration of each of the member's connectors that fills it, on the server the integration names —
// two sites of Jira are one Atlassian server. A role none of the member's connectors fills gives no
// server, and is still said among its roles.
@Injectable()
export class CodeGrantsUtils {
  constructor(
    private readonly integrations: IntegrationsUtils,
    private readonly optional: OptionalUtils,
    private readonly limits: PolicyLimitsUtils,
  ) {}

  agentOf(agent: ActorType, connectors: readonly ConnectorView[]): AgentGrantsView {
    const facts = this.factsOf(agent, connectors);
    const runnerTools = RUNNER_TOOLS_OF[RUNNER_ACCESS[agent]];
    return {
      agent,
      runsCommands: this.limits.runsCommands(agent),
      servers: [this.workflowServerOf(agent)]
        .concat(this.optional.itemsWhen(runnerTools.length > 0, [this.runnerServerOf(runnerTools)]))
        .concat(this.serversOf(facts, connectors)),
      roles: connectorRoleSchema.options.flatMap((role) => this.roleOf(agent, role)),
    };
  }

  private workflowServerOf(agent: ActorType): CodeServerView {
    return {
      origin: 'workflow',
      server: WORKFLOW_SERVER,
      connector: null,
      tools: Array.from(WORKFLOW_TOOLS[agent]),
      roles: [],
    };
  }

  private runnerServerOf(tools: readonly string[]): CodeServerView {
    return {
      origin: 'runner',
      server: RUNNER_SERVER,
      connector: null,
      tools: Array.from(tools),
      roles: [],
    };
  }

  // Each role the agent is given, filled by each of the member's connectors the code integrates in it.
  private factsOf(agent: ActorType, connectors: readonly ConnectorView[]): CodeRoleFact[] {
    return connectorRoleSchema.options.flatMap((role) =>
      this.optional
        .listOf(ROLE_ACCESS[agent][role])
        .flatMap((access) => this.factsOfRole(role, access, connectors)),
    );
  }

  private factsOfRole(
    role: ConnectorRole,
    access: ToolAccess,
    connectors: readonly ConnectorView[],
  ): CodeRoleFact[] {
    return connectors
      .filter((connector) => this.integrations.fills(connector, role))
      .flatMap((filler) =>
        this.optional
          .listOf(
            this.integrations.toolsOf({
              connector: { key: filler.key, tracker: filler.tracker },
              role,
              access,
            }),
          )
          .map((granted) => ({
            role,
            access,
            filler,
            server: granted.agentConnectorKey,
            tools: granted.tools,
          })),
      );
  }

  // One server per key the integrations name, in the order they first come: its tools each once, the
  // member's connector of its key, and the roles it serves.
  private serversOf(
    facts: readonly CodeRoleFact[],
    connectors: readonly ConnectorView[],
  ): CodeServerView[] {
    return Array.from(new Set(facts.map((fact) => fact.server)), (server): CodeServerView => {
      const onServer = facts.filter((fact) => fact.server === server);
      return {
        origin: 'connector',
        server,
        connector:
          connectors
            .filter((connector) => connector.key === server)
            .map((connector) => this.connectorOf(connector))[0] ?? null,
        tools: Array.from(new Set(onServer.flatMap((fact) => fact.tools))),
        roles: this.rolesOn(onServer),
      };
    });
  }

  // The roles a server serves, each once with its access and the connectors that fill it there.
  private rolesOn(facts: readonly CodeRoleFact[]): CodeRoleView[] {
    return Array.from(new Set(facts.map((fact) => fact.role)), (role) => {
      const ofRole = facts.filter((fact) => fact.role === role);
      return {
        role,
        access: ofRole[0].access,
        fillers: ofRole.map((fact) => this.connectorOf(fact.filler)),
      };
    });
  }

  // An agent's access to a role, when it has one.
  private roleOf(agent: ActorType, role: ConnectorRole): AgentRoleView[] {
    return this.optional.listOf(ROLE_ACCESS[agent][role]).map((access) => ({ role, access }));
  }

  private connectorOf(connector: ConnectorView): PolicyConnectorView {
    return { id: connector.id, key: connector.key, name: connector.name };
  }
}

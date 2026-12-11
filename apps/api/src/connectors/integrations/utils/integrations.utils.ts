import { Inject, Injectable } from '@nestjs/common';
import { CONNECTOR_INTEGRATIONS } from '../../connectors.constants';
import { ACCESS_GRANTS } from '../integrations.constants';
import type {
  IntegrableConnector,
  Integration,
  RoleTools,
  RoleToolsQuery,
} from '../integrations.interface';
import type { ConnectorRole } from '../integrations.types';

// What the code integrates of a connector (the plug-ins' integrations): the roles it fills, and the
// tools an agent gets in a role for an access. A connector no integration names fills no role and
// gives no tool.
@Injectable()
export class IntegrationsUtils {
  constructor(
    @Inject(CONNECTOR_INTEGRATIONS) private readonly integrations: readonly Integration[],
  ) {}

  rolesOf(connector: IntegrableConnector): ConnectorRole[] {
    return Array.from(
      new Set(
        this.integrations
          .filter((integration) => integration.fills(connector))
          .map((integration) => integration.role),
      ),
    );
  }

  fills(connector: IntegrableConnector, role: ConnectorRole): boolean {
    return this.rolesOf(connector).includes(role);
  }

  // The guide of every integration, each once: what the API checks it holds when it starts.
  guides(): string[] {
    return Array.from(new Set(this.integrations.map((integration) => integration.guide)));
  }

  // Every tool the integrations give on one MCP server, read and write, each once: what the code knows
  // a server answers with when it cannot be asked (D155).
  toolsOnServer(agentConnectorKey: string): string[] {
    return Array.from(
      new Set(
        this.integrations
          .filter((integration) => integration.agentConnectorKey === agentConnectorKey)
          .flatMap((integration) => integration.tools.read.concat(integration.tools.write)),
      ),
    );
  }

  toolsOf({ connector, role, access }: RoleToolsQuery): RoleTools | null {
    const integration = this.integrations.find(
      (candidate) => candidate.role === role && candidate.fills(connector),
    );
    return (
      (integration && {
        role,
        agentConnectorKey: integration.agentConnectorKey,
        tools: ACCESS_GRANTS[access].flatMap((granted) => integration.tools[granted]),
        guide: integration.guide,
      }) ??
      null
    );
  }
}

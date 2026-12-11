import { Injectable } from '@nestjs/common';
import { CODE_HOST_ACTORS, ROLE_ACCESS } from '../../../actors/actor-definitions.constants';
import type { RoleTools } from '../../../connectors/integrations/integrations.interface';
import type { ConnectorRole } from '../../../connectors/integrations/integrations.types';
import { IntegrationsUtils } from '../../../connectors/integrations/utils/integrations.utils';
import type { ServerGrant, SessionTools, SessionToolsInput } from '../planning.interface';
import type { RoleGuides, SessionGuidesInput } from '../planning.types';

// What a session reaches of the connectors of its projects: for each role its agent is
// given (ROLE_ACCESS), the tools of the connector each project chose for it, read or read and write,
// on the MCP server the integration names. A role the agent is not given, or a connector the code
// does not integrate, gives nothing. The actors that read the code host also need the connectors of
// their projects' code hosts.
@Injectable()
export class SessionToolsUtils {
  constructor(private readonly integrations: IntegrationsUtils) {}

  of({ actorType, connections, codeHostKeys }: SessionToolsInput): SessionTools {
    const roles = this.rolesOf({ actorType, connections });
    return {
      connectorKeys: [
        ...new Set([
          ...roles.map((role) => role.agentConnectorKey),
          ...CODE_HOST_ACTORS.filter((type) => type === actorType).flatMap(() => codeHostKeys),
        ]),
      ],
      grants: this.grantsOf(roles),
    };
  }

  // The tools of each MCP server, each once, whatever the roles and the projects that give them.
  private grantsOf(roles: readonly RoleTools[]): ServerGrant[] {
    const servers = [...new Set(roles.map((role) => role.agentConnectorKey))];
    return servers.map((server) => ({
      server,
      tools: [
        ...new Set(
          roles.filter((role) => role.agentConnectorKey === server).flatMap((role) => role.tools),
        ),
      ],
    }));
  }

  // The guides its prompt reads, by role: those of the integrations it reaches, each once.
  guidesOf(input: SessionGuidesInput): RoleGuides {
    const roles = this.rolesOf(input);
    const guidesIn = (role: ConnectorRole): string[] => [
      ...new Set(roles.filter((tools) => tools.role === role).map((tools) => tools.guide)),
    ];
    return {
      tickets: guidesIn('tickets'),
      documentation: guidesIn('documentation'),
      logs: guidesIn('logs'),
    };
  }

  private rolesOf({ actorType, connections }: SessionGuidesInput): RoleTools[] {
    return connections.flatMap((connection): RoleTools[] => {
      const access = ROLE_ACCESS[actorType][connection.role];
      const tools =
        access &&
        this.integrations.toolsOf({
          connector: { key: connection.connectorKey, tracker: connection.tracker },
          role: connection.role,
          access,
        });
      return tools ? [tools] : [];
    });
  }
}

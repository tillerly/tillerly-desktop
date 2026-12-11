import type { TrackerKind } from '../trackers/trackers.types';
import type { ConnectorRole, ToolAccess, ToolsByAccess } from './integrations.types';

// What an integration reads of a connector to know whether it integrates it.
export interface IntegrableConnector {
  key: string;
  tracker: TrackerKind | null;
}

// A connector the code integrates in one role: which connectors it is, the MCP connector the
// agents reach it through, its tools by access, and the guide its prompts read. A connector no
// integration names (a custom MCP server) fills no role.
export interface Integration {
  role: ConnectorRole;
  fills: (connector: IntegrableConnector) => boolean;
  // The connector whose MCP server the agents use: the tracker's companion for a site of Jira.
  agentConnectorKey: string;
  tools: ToolsByAccess;
  // The prompt fragment that tells the agents how to use it: its file under
  // apps/api/src/providers, in its provider's prompts/ (`<vendor>/prompts/<name>.md`).
  guide: string;
}

// The tools an agent gets in one role, on the MCP connector of the integration.
export interface RoleTools {
  role: ConnectorRole;
  agentConnectorKey: string;
  tools: readonly string[];
  guide: string;
}

// What asks for the tools of a role: the connector a project chose for it, and the access.
export interface RoleToolsQuery {
  connector: IntegrableConnector;
  role: ConnectorRole;
  access: ToolAccess;
}

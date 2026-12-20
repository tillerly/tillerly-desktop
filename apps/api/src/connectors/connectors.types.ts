import type { z } from 'zod';
import type { ConnectorRecord } from './connectors.interface';
import type {
  authSchemeSchema,
  connectorAuthModeSchema,
  connectorGroupSchema,
  connectorKindSchema,
  createConnectorBodySchema,
  updateConnectorBodySchema,
  connectorViewSchema,
  connectorGuidanceSchema,
} from './connectors.validators';

// mcp: an MCP server the agent calls. api: an HTTP API this service calls for the agent.
export type ConnectorKind = z.infer<typeof connectorKindSchema>;

// harness: authorized inside the harness (Claude login, claude.ai connector). credential: stored here.
export type ConnectorAuthMode = z.infer<typeof connectorAuthModeSchema>;

export type AuthScheme = z.infer<typeof authSchemeSchema>;

// Where the dashboard lists a connector, by what it is for: a project's tickets, its code host, its
// CI, its logs, its documentation, or else.
export type ConnectorGroup = z.infer<typeof connectorGroupSchema>;

// What the URL of the agents' MCP server of an API is joined after (D166): nothing — the URL is whole,
// GitHub's —, or the connector's URL — gitlab.com's, beside its REST API, read-only on its card —, so that
// the server moves with the API it belongs to, and the connection test asks it (D166).
export type AgentMcpBase = 'none' | 'connector_url';

export type CreateConnectorBody = z.infer<typeof createConnectorBodySchema>;

export type UpdateConnectorBody = z.infer<typeof updateConnectorBodySchema>;

// What names a connector's tools in a run.
export type ConnectorNaming = Pick<
  ConnectorRecord,
  'key' | 'name' | 'kind' | 'authMode' | 'harnessServerName'
>;

export type ConnectorView = z.infer<typeof connectorViewSchema>;

export type ConnectorGuidance = z.infer<typeof connectorGuidanceSchema>;

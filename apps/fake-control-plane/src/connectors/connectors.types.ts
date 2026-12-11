import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// A connector of the tenant by its id, refused CONNECTOR_NOT_FOUND when it has none of that id: what a
// project's connections and a tool's rule name.
export type ConnectorLookup = (id: string) => ConnectorView;

// Whether a connector a person adds names a tracker: an API's site, or an MCP server.
export type AddedConnectorKind = 'api' | 'mcp';

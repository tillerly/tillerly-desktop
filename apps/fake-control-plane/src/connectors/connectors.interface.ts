import type {
  ConnectorGroup,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import type { ConnectorRole } from '@tillerly/contracts/connectors/integrations/integrations.types';

// The connectors of a tenant in the fake's memory.
export interface ConnectorsState {
  connectors: ConnectorView[];
}

// A built-in connector of the example, the facts its view is built from.
export interface ExampleConnector {
  id: string;
  key: string;
  name: string;
  description: string;
  url: string;
  tracker: string | null;
  group: ConnectorGroup;
  roles: ConnectorRole[];
  credentialHelp: string;
  ticketsKey: string | null;
  credentialLabel: string;
  credentialUsername: string | null;
}

// What a connector a person adds is, by whether it names a tracker (CreateConnectorBody): its kind,
// its roles and its group — a tracker's site, or an MCP server.
export interface AddedConnectorShape {
  kind: ConnectorView['kind'];
  roles: ConnectorRole[];
  group: ConnectorGroup;
}

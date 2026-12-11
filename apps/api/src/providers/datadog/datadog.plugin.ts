import type { ConnectorPlugin } from '../../connectors/connector-plugin.interface';
import { DATADOG_CONNECTOR, DATADOG_LOGS } from './mcp/datadog.constants';

// Datadog's MCP server: the Logs a triage reads. The service never calls it but for a connection
// test, so it brings no adapter.
export const DATADOG_PLUGIN: ConnectorPlugin = {
  connectors: [DATADOG_CONNECTOR],
  integrations: [DATADOG_LOGS],
  providers: [],
  codeHosts: [],
  ticketTrackers: [],
  ciProviders: [],
  ciLogReaders: [],
};

import type { ConnectorPlugin } from '../../connectors/connector-plugin.interface';
import { SLACK_CONNECTOR } from './mcp/slack.constants';

// Slack's MCP server: in the catalogue, integrated in no role yet.
export const SLACK_PLUGIN: ConnectorPlugin = {
  connectors: [SLACK_CONNECTOR],
  integrations: [],
  providers: [],
  codeHosts: [],
  ticketTrackers: [],
  ciProviders: [],
  ciLogReaders: [],
};

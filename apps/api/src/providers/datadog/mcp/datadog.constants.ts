import type { CatalogueConnector } from '../../../connectors/connectors.interface';
import type { Integration } from '../../../connectors/integrations/integrations.interface';

export const DATADOG_CONNECTOR_KEY = 'datadog';
// Datadog's guide, the agents' prompt fragment: its file under apps/api/src/providers.
export const DATADOG_GUIDE = 'datadog/prompts/datadog.md';

// Datadog starts as it is today: authorized inside Claude Code (the claude.ai Datadog connector).
export const DATADOG_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: DATADOG_CONNECTOR_KEY,
    name: 'Datadog',
    description:
      'The Logs of a project: its triage reads the errors of the service named after its repository. A stored credential is an API key and an application key; set the MCP endpoint of your Datadog site.',
    kind: 'mcp',
    authMode: 'harness',
    authScheme: 'key_pair',
    url: 'https://mcp.datadoghq.eu/api/unstable/mcp-server/mcp',
    harnessServerName: 'claude_ai_Datadog',
    tracker: null,
    minimumTools: null,
  },
  guidance: {
    credentialHelp: 'datadog',
    harnessHelp: 'datadog',
    apiUrlExample: null,
    ticketsKey: null,
  },
  group: 'logs',
  agentMcp: null,
};

// The Logs of a project on Datadog, through its MCP server.
export const DATADOG_LOGS: Integration = {
  role: 'logs',
  fills: ({ key }) => key === DATADOG_CONNECTOR_KEY,
  agentConnectorKey: DATADOG_CONNECTOR_KEY,
  tools: {
    read: [
      'list_datadog_skills',
      'load_datadog_skill',
      'search_datadog_logs',
      'analyze_datadog_logs',
      'search_datadog_error_tracking_issues',
      'get_datadog_error_tracking_issue',
      'analyze_datadog_error_tracking_errors',
      'search_datadog_spans',
      'get_datadog_trace',
      'search_datadog_entities',
    ],
    write: [],
  },
  guide: DATADOG_GUIDE,
};

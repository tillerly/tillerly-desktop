import type { CatalogueConnector } from '../../../connectors/connectors.interface';

// Slack starts authorized inside Claude Code (the claude.ai Slack connector). It fills no role: an
// agent reaches its tools through a rule of the member's Policy alone (D153).
export const SLACK_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: 'slack',
    name: 'Slack',
    description:
      'It fills no role of a project: an agent reaches its tools only when a rule of your Policy allows them.',
    kind: 'mcp',
    authMode: 'harness',
    authScheme: 'bearer',
    url: 'https://mcp.slack.com/mcp',
    harnessServerName: 'claude_ai_Slack',
    tracker: null,
    minimumTools: null,
  },
  guidance: { credentialHelp: null, harnessHelp: 'slack', apiUrlExample: null, ticketsKey: null },
  group: 'other',
  agentMcp: null,
};

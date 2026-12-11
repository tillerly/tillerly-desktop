import type { CatalogueConnector } from '../../../connectors/connectors.interface';

// Slack starts authorized inside Claude Code (the claude.ai Slack connector).
export const SLACK_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: 'slack',
    name: 'Slack',
    description:
      'Not integrated in any role of a project yet: no agent reaches it until the code integrates it.',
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

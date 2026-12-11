import type { CatalogueConnector } from '../../../connectors/connectors.interface';
import type { Integration } from '../../../connectors/integrations/integrations.interface';

export const ATLASSIAN_CONNECTOR_KEY = 'atlassian';
// Confluence's guide, the agents' prompt fragment: its file under apps/api/src/providers.
export const CONFLUENCE_GUIDE = 'atlassian/prompts/confluence.md';

// The Atlassian MCP server's tools that read anything of the site, Jira or Confluence.
export const ATLASSIAN_READ = [
  'getAccessibleAtlassianResources',
  'atlassianUserInfo',
  'discover',
  'executeRead',
  'getContentFormatGuide',
  'search',
];

// Atlassian is born with a stored credential (D182): an API token sent to its MCP server as Basic
// auth, in the session's MCP configuration. Claude Code's sessions load no server of `claude mcp add`,
// so the user-scope Atlassian server it once used never reaches them; a member's connector created
// before keeps its mode, and the check before a run says why it no longer starts.
export const ATLASSIAN_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: ATLASSIAN_CONNECTOR_KEY,
    name: 'Atlassian',
    description:
      'The MCP server the agents reach Jira (the Tickets of a project on a Jira site) and Confluence (the Documentation of a project) through. Its credential is a personal API token with granular scopes, sent as Basic auth (email and token); your admin must enable API token authentication.',
    kind: 'mcp',
    authMode: 'credential',
    authScheme: 'basic',
    url: 'https://mcp.atlassian.com/v2/mcp',
    harnessServerName: null,
    tracker: null,
    // With fewer tools, the API token misses its granular scopes and gets only Teamwork Graph.
    minimumTools: {
      count: 5,
      missing:
        'the API token misses the granular Jira scopes (read:jira-work and the write scopes), so the Jira tools are hidden',
    },
  },
  guidance: {
    credentialHelp: 'atlassian',
    harnessHelp: 'atlassian',
    apiUrlExample: null,
    ticketsKey: null,
  },
  group: 'documentation',
  agentMcp: null,
};

// The Documentation of a project on Confluence, through the Atlassian MCP server.
export const CONFLUENCE_DOCUMENTATION: Integration = {
  role: 'documentation',
  fills: ({ key }) => key === ATLASSIAN_CONNECTOR_KEY,
  agentConnectorKey: ATLASSIAN_CONNECTOR_KEY,
  tools: {
    read: ATLASSIAN_READ.concat([
      'getConfluenceContent',
      'searchConfluence',
      'getConfluencePage',
      'getConfluencePageDescendants',
      'searchConfluenceUsingCql',
    ]),
    // executeWrite runs any operation `discover` finds, on Jira as on Confluence: only an agent
    // that writes the documentation gets it, never one that only writes tickets.
    write: [
      'createConfluenceContent',
      'updateConfluenceContent',
      'createConfluencePage',
      'updateConfluencePage',
      'executeWrite',
    ],
  },
  guide: CONFLUENCE_GUIDE,
};

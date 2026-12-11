import { ACME_IDS } from '../world/world.constants';
import type { AddedConnectorShape, ExampleConnector } from './connectors.interface';
import type { AddedConnectorKind } from './connectors.types';

// The refusals of a connector, as the API names them (ConnectorNotFound, ConnectorHasNoCredential).
export const CONNECTOR_NOT_FOUND = 'CONNECTOR_NOT_FOUND';
export const CONNECTOR_HAS_NO_CREDENTIAL = 'CONNECTOR_HAS_NO_CREDENTIAL';

// The example's built-in connectors: the tracker's site its projects' tickets are on, and the
// code host. Their credentials are set in Acme, a hint of four characters shown, never the secret.
export const ACME_JIRA: ExampleConnector = {
  id: ACME_IDS.jiraConnector,
  key: 'jira',
  name: 'Jira',
  description: "Acme's tickets, on its Jira site.",
  url: 'https://acme.atlassian.net',
  tracker: 'jira',
  group: 'tickets',
  roles: ['tickets'],
  credentialHelp: 'jira',
  ticketsKey: null,
  credentialLabel: 'Acme Jira token',
  credentialUsername: 'robin@acme.example.com',
};

export const ACME_CODE_HOST: ExampleConnector = {
  id: ACME_IDS.codeHostConnector,
  key: 'github',
  name: 'GitHub',
  description: "Acme's repositories and pull requests.",
  url: 'https://api.github.com',
  tracker: null,
  group: 'code_host',
  roles: [],
  credentialHelp: 'github',
  ticketsKey: null,
  credentialLabel: 'Acme GitHub token',
  credentialUsername: null,
};

export const EXAMPLE_CONNECTORS: readonly ExampleConnector[] = [ACME_JIRA, ACME_CODE_HOST];

// The tools the example's connectors' servers answer (D155), as the Policies page lists them.
export const EXAMPLE_CONNECTOR_TOOLS: readonly string[] = [
  'search_issues',
  'get_issue',
  'add_comment',
];

// A connector a person adds (POST /api/tenants/:tenantId/connectors), by whether it names a
// tracker: the site of a tracker, with the tickets' role, or an MCP server of no role.
export const ADDED_CONNECTOR_SHAPES: Record<AddedConnectorKind, AddedConnectorShape> = {
  api: { kind: 'api', roles: ['tickets'], group: 'tickets' },
  mcp: { kind: 'mcp', roles: [], group: 'other' },
};

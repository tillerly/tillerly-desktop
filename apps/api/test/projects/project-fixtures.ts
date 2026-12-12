import type {
  DocumentationConnection,
  ProjectConnection,
  ProjectConnections,
  ProjectRecord,
  TicketsConnection,
} from '../../src/projects/projects.interface';
import { OWNER } from '../tenancy/owner-fixtures';

// The projects of the API's tests: a repository of the folder with the connectors given, and its
// connector of each role — Tickets, Documentation, or none.
//
// A connector of a project in one role: built in, of the key given.
export const connectionOf = (
  role: ProjectConnection['role'],
  connectorKey: string,
  change: Partial<ProjectConnection> = {},
): ProjectConnection => ({
  role,
  connectorId: `connector-${connectorKey}`,
  connectorKey,
  connectorName: connectorKey,
  tracker: null,
  builtIn: true,
  url: null,
  ...change,
});

// The Tickets of a project: a Jira site, its project key, its label.
export const ticketsOf = (change: Partial<TicketsConnection> = {}): TicketsConnection => ({
  ...connectionOf('tickets', 'jira-acme', {
    tracker: 'jira',
    builtIn: false,
    url: 'https://acme.atlassian.net/',
  }),
  projectKey: 'ACME',
  label: null,
  ...change,
});

// The Documentation of a project: the built-in Atlassian connector, and the pages given (none by
// default).
export const documentationOf = (
  change: Partial<DocumentationConnection> = {},
): DocumentationConnection => ({
  ...connectionOf('documentation', 'atlassian'),
  adrLocation: null,
  domainLocation: null,
  ...change,
});

export const NO_CONNECTORS: ProjectConnections = { tickets: null, documentation: null, logs: null };

// A repository of the folder, enabled, present, with the connectors given and none other.
export const projectRecord = (
  name: string,
  connectors: Partial<ProjectConnections> = {},
  change: Partial<ProjectRecord> = {},
): ProjectRecord => ({
  id: `p-${name}`,
  memberId: OWNER.memberId,
  name,
  path: `/p/${name}`,
  remoteUrl: null,
  codeHost: null,
  codeHostRepo: null,
  baseBranch: 'develop',
  detectedBaseBranch: 'develop',
  chosenBaseBranch: null,
  enabled: true,
  present: true,
  connectors: { ...NO_CONNECTORS, ...connectors },
  ...change,
});

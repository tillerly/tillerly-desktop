import { NO_GUIDANCE } from '@tillerly/contracts/connectors/connectors.constants';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type {
  DocumentationConnectionView,
  ProjectConnectionView,
  ProjectView,
  TicketsConnectionView,
} from '@tillerly/contracts/projects/projects.types';

// The fixtures of the projects and the connectors they choose, typed by the contract: a field added
// to the API fails the type-check here before it fails a test. Imported by the tests only.

// The projects of the dashboard's tests and the connectors they choose, typed by the contract:
// their tickets, documentation and logs, a project, a connector, and the connectors of each role.
//
// The tickets of the Payments team, on the built-in Jira connector.
export const JIRA_TICKETS: TicketsConnectionView = {
  connectorId: 'connector-jira',
  connectorKey: 'jira',
  name: 'Jira',
  tracker: 'jira',
  siteUrl: 'https://acme.atlassian.net',
  ticketUrlTemplate: { template: 'https://acme.atlassian.net/browse/{key}', keyPattern: null },
  projectKey: 'PAYX',
  label: null,
};

export const ATLASSIAN_DOCS: DocumentationConnectionView = {
  connectorId: 'connector-atlassian',
  connectorKey: 'atlassian',
  name: 'Atlassian',
  adrLocation: 'https://acme.atlassian.net/wiki/spaces/ENG/pages/42',
  domainLocation: 'https://acme.atlassian.net/wiki/spaces/ENG/pages/43',
};

export const DATADOG_LOGS: ProjectConnectionView = {
  connectorId: 'connector-datadog',
  connectorKey: 'datadog',
  name: 'Datadog',
};

// A project of the Payments team: its tickets on Jira, nothing else chosen, its triage off.
export const projectView = (overrides: Partial<ProjectView> = {}): ProjectView => ({
  id: 'project-checkout',
  name: 'acme-loan-checkout-web',
  path: '/Users/you/projects/acme-loan-checkout-web',
  remoteUrl: 'git@bitbucket.org:acme/acme-loan-checkout-web.git',
  codeHostRepo: 'acme/acme-loan-checkout-web',
  baseBranch: 'develop',
  detectedBaseBranch: 'develop',
  chosenBaseBranch: null,
  enabled: true,
  present: true,
  connectors: { tickets: JIRA_TICKETS, documentation: null, logs: null },
  triage: { everyHours: null, maxWindowHours: 24, nextRunAt: null, lastRunAt: null, active: null },
  followComments: true,
  openTickets: 0,
  openHumanActions: 0,
  ...overrides,
});

// A connector as the API answers it: none of its own words, in Other, unless told.
export const connectorView = (overrides: Partial<ConnectorView>): ConnectorView => ({
  id: 'connector-x',
  key: 'x',
  name: 'X',
  description: '',
  kind: 'mcp',
  authMode: 'harness',
  authScheme: 'bearer',
  url: null,
  harnessServerName: null,
  tracker: null,
  roles: [],
  siteUrl: null,
  builtIn: true,
  status: 'unknown',
  statusMessage: null,
  checkedAt: null,
  serverName: null,
  credential: null,
  usedBy: [],
  guidance: NO_GUIDANCE,
  group: 'other',
  ...overrides,
});

// The connectors a project can choose from: two sites of Jira for its tickets, Atlassian for its
// documentation, Datadog for its logs, and a custom server that fills no role.
export const ROLE_CONNECTORS: ConnectorView[] = [
  connectorView({
    id: 'connector-jira',
    key: 'jira',
    name: 'Jira',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    tracker: 'jira',
    roles: ['tickets'],
    group: 'tickets',
    siteUrl: 'https://acme.atlassian.net',
    guidance: { credentialHelp: 'jira', harnessHelp: null, apiUrlExample: null, ticketsKey: null },
  }),
  connectorView({
    id: 'connector-jira-lending',
    key: 'jira-lending',
    name: 'Jira Lending',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    tracker: 'jira',
    roles: ['tickets'],
    group: 'tickets',
    siteUrl: 'https://lending.atlassian.net',
    builtIn: false,
  }),
  connectorView({
    id: 'connector-atlassian',
    key: 'atlassian',
    name: 'Atlassian',
    roles: ['documentation'],
    group: 'documentation',
    guidance: {
      credentialHelp: 'atlassian',
      harnessHelp: 'atlassian',
      apiUrlExample: null,
      ticketsKey: null,
    },
  }),
  connectorView({
    id: 'connector-datadog',
    key: 'datadog',
    name: 'Datadog',
    roles: ['logs'],
    group: 'logs',
  }),
  connectorView({ id: 'connector-notes', key: 'notes', name: 'Team notes', builtIn: false }),
];

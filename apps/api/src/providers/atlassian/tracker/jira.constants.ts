import { ATLASSIAN_CONNECTOR_KEY, ATLASSIAN_READ } from '../mcp/atlassian.constants';
import type { CatalogueConnector } from '../../../connectors/connectors.interface';
import type {
  TrackerSprintState,
  TrackerStatusCategory,
} from '../../../connectors/trackers/trackers.types';
import type { Integration } from '../../../connectors/integrations/integrations.interface';
import type { SiteFieldIds } from './jira.interface';
import { HOUR_MS } from '../../../common/common.constants';

export const JIRA_CONNECTOR_KEY = 'jira';

// Where a ticket is on its site: this path, then its key.
export const JIRA_TICKET_PATH = 'browse/';

// Jira's guide, the agents' prompt fragment: its file under apps/api/src/providers.
export const JIRA_GUIDE = 'atlassian/prompts/jira.md';

// The type of Jira's epics, in lower case: an issue of this type groups tickets.
export const JIRA_EPIC_TYPE = 'epic';

// A key of Jira's, as the prompts' examples show one.
export const JIRA_KEY_EXAMPLE = 'ABC-12345';

// A Jira project's key, as a project's Tickets name it: one word.
export const JIRA_PROJECT_KEY = /^\S+$/;
export const JIRA_PROJECT_KEY_EXAMPLE = 'PAYX';

export const JIRA_PAGE_SIZE = 100;
export const JIRA_LATEST_COMMENTS = 20;
// The statuses of Jira's that refuse the credential: a 401 only. Its 403 says the token cannot read a
// board or its tickets — the credential works —, so a connection test leaves it as it was (tested in
// credential-probe.spec.ts).
export const JIRA_REFUSED_STATUSES: readonly number[] = [401];

// What Jira's refusals say.
export const JIRA_REFUSALS: ReadonlyMap<number, string> = new Map([
  [401, 'Jira refused the credential (401): the email or the token is wrong'],
  [403, 'Jira refused the request (403): the token cannot read this board or these tickets'],
]);
export const SPRINT_FIELD_TTL_MS = HOUR_MS;
// A site whose fields were never read: no sprint field, no story points field.
export const NO_FIELD_IDS: SiteFieldIds = { id: null, storyPointsField: null };

// The sprints of a Jira ticket: a custom field of Jira Software, with its own id on every site.
export const SPRINT_FIELD_TYPE = 'com.pyxis.greenhopper.jira:gh-sprint';

// The names Jira gives the field of the story points, the first found wins: company-managed
// projects, then team-managed ones. Compared in lower case.
export const STORY_POINTS_FIELD_NAMES: readonly string[] = ['story points', 'story point estimate'];

export const ISSUE_FIELDS = [
  'summary',
  'status',
  'issuetype',
  'priority',
  'assignee',
  'labels',
  'components',
  'project',
  'parent',
  'updated',
];

// Jira's status categories, in the words of every tracker. A category Jira adds one day is to do.
export const JIRA_STATUS_CATEGORY: Readonly<Partial<Record<string, TrackerStatusCategory>>> = {
  new: 'todo',
  indeterminate: 'in_progress',
  done: 'done',
};

export const JIRA_SPRINT_STATE: Readonly<Partial<Record<string, TrackerSprintState>>> = {
  active: 'active',
  future: 'future',
  closed: 'closed',
};

// Jira's name, as a member reads it: its built-in connector's and its failure strategy's (D196).
export const JIRA_NAME = 'Jira';

// The built-in Jira connector: a site of Jira, read by this service with its own credential on its
// Site URL. A project on another site chooses the Jira site a human added for it.
export const JIRA_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: JIRA_CONNECTOR_KEY,
    name: JIRA_NAME,
    description:
      'A site of Jira: the Tickets of the projects that choose it, read on its Site URL. The Builder reads their tickets through this service, read-only, and their agents use Atlassian. Until its Site URL is set, its projects are not read. Create an Atlassian API token (email and token, Basic auth). A project on another site chooses the Jira site added for it.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    url: null,
    harnessServerName: null,
    tracker: 'jira',
    minimumTools: null,
  },
  guidance: { credentialHelp: 'jira', harnessHelp: null, apiUrlExample: null, ticketsKey: null },
  group: 'tickets',
  agentMcp: null,
};

// The Tickets of a project on a site of Jira (the Jira connector, a Jira site), which the agents
// reach through the tracker's MCP companion, the Atlassian MCP server.
export const JIRA_TICKETS: Integration = {
  role: 'tickets',
  fills: ({ tracker }) => tracker === 'jira',
  agentConnectorKey: ATLASSIAN_CONNECTOR_KEY,
  tools: {
    read: [
      ...ATLASSIAN_READ,
      'searchJiraIssuesUsingJql',
      'getJiraIssue',
      'getJiraProjectIssueTypesMetadata',
      'getJiraIssueTypeMetaWithFields',
      'getIssueLinkTypes',
      'getTransitionsForJiraIssue',
    ],
    write: [
      'createJiraIssue',
      'editJiraIssue',
      'transitionJiraIssue',
      'addCommentToJiraIssue',
      'addOrEditJiraIssueComment',
      'createIssueLink',
    ],
  },
  guide: JIRA_GUIDE,
};

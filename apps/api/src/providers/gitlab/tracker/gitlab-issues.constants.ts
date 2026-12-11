import type { Integration } from '../../../connectors/integrations/integrations.interface';
import type { TrackerStatusCategory } from '../../../connectors/trackers/trackers.types';
import { GITLAB_CONNECTOR_KEY } from '../gitlab.constants';
import type {
  GitLabAssignee,
  GitLabIssueEpic,
  GitLabIterationRule,
} from './gitlab-issues.interface';
import type { GitLabAssignment, GitLabIssueState } from './gitlab-issues.types';

export const GITLAB_TRACKER_KIND = 'gitlab';

// GitLab's guide, the agents' prompt fragment: its file under apps/api/src/providers.
export const GITLAB_ISSUES_GUIDE = 'gitlab/prompts/gitlab.md';

// An issue's key, as the prompts' examples show one.
export const GITLAB_KEY_EXAMPLE = 'acme/platform/shop#12';

// One segment of a path of GitLab's: a group's, a subgroup's or a project's.
const GITLAB_PATH_SEGMENT = '[A-Za-z0-9_.-]+';

// An issue's key, GitLab's own reference: its project's path, of two segments or more — a group,
// its subgroups, the project —, then its number in its project. The slots of its page are these two
// parts (GITLAB_ISSUE_URL).
export const GITLAB_ISSUE_KEY = new RegExp(
  `^((?:${GITLAB_PATH_SEGMENT}/)+${GITLAB_PATH_SEGMENT})#(\\d+)$`,
);
// A project named as a project's Issues project: its path with its groups, nothing else — its group,
// of one segment or more, then its own name (GitLabProjectPathUtils reads the two).
export const GITLAB_PROJECT_PATH = new RegExp(
  `^(${GITLAB_PATH_SEGMENT}(?:/${GITLAB_PATH_SEGMENT})*)/(${GITLAB_PATH_SEGMENT})$`,
);
export const GITLAB_PROJECT_PATH_EXAMPLE = 'acme/platform/shop';
// The page of an issue: gitlab.com/<path>/-/issues/<number>, from the parts of its key.
export const GITLAB_ISSUE_URL = '{1}/-/issues/{2}';

// An epic of an issue, as GitLab's REST API links it: `/groups/<path>/-/epics/<iid>`, the page of its
// group's epic.
export const GITLAB_EPIC_URL = /\/groups\/(.+)\/-\/epics\/(\d+)/;
// An epic's key, GitLab's reference to a group's epic from elsewhere: `<group path>&<iid>`.
export const GITLAB_EPIC_KEY_SEPARATOR = '&';

// The issues one page answers (GitLab's most), and the newest notes read of an issue.
export const GITLAB_ISSUE_PAGE = 100;
export const GITLAB_LATEST_COMMENTS = 20;

// GitLab's words for an issue's state, as its status is shown.
export const GITLAB_ISSUE_STATUS: Record<GitLabIssueState, string> = {
  opened: 'Open',
  closed: 'Closed',
};

// Where an issue is in the work, as on GitHub: open and assigned, someone is on it; closed,
// it is done.
export const GITLAB_STATUS_CATEGORIES: Record<
  GitLabIssueState,
  Record<GitLabAssignment, TrackerStatusCategory>
> = {
  opened: { assigned: 'in_progress', unassigned: 'todo' },
  closed: { assigned: 'done', unassigned: 'done' },
};

// An issue nobody is on, and one under no epic.
export const GITLAB_UNASSIGNED: GitLabAssignee = { name: null, id: null, assignment: 'unassigned' };
export const GITLAB_NO_EPIC: GitLabIssueEpic = { key: null, summary: null };

// An iteration's state as a sprint's, by its dates and today's (YYYY-MM-DD, compared as written): the
// first that holds; none, today is within it and it is the active one.
export const GITLAB_ITERATION_STATES: readonly GitLabIterationRule[] = [
  { holds: (iteration, today) => iteration.due_date < today, state: 'closed' },
  { holds: (iteration, today) => iteration.start_date > today, state: 'future' },
];

// GitLab's types of an issue, in its own words; a type missing here is shown as an issue.
export const GITLAB_ISSUE_TYPES: ReadonlyMap<string, string> = new Map([
  ['issue', 'Issue'],
  ['incident', 'Incident'],
  ['test_case', 'Test case'],
  ['task', 'Task'],
]);
export const GITLAB_DEFAULT_ISSUE_TYPE = 'Issue';
// The type of an issue GitLab answers none for.
export const GITLAB_DEFAULT_ISSUE_TYPE_KEY = 'issue';

// A date as an iteration's are written, YYYY-MM-DD: the first characters of a date's ISO form.
export const GITLAB_DATE_LENGTH = 10;

// The open epics of a project's group and of its ancestors, the most recently updated first, whose
// title or description holds the words: a group's work items of type Epic, which GitLab reads
// over GraphQL only since its Epics API was deprecated (17.0). On a tier with no epics, none.
export const GITLAB_EPICS_QUERY = `
  query GroupEpics($group: ID!, $search: String, $first: Int!) {
    group(fullPath: $group) {
      workItems(types: [EPIC], state: opened, search: $search, sort: UPDATED_DESC, includeAncestors: true, first: $first) {
        nodes { iid title updatedAt namespace { fullPath } }
      }
    }
  }
`;

// The Tickets of a project on GitLab's issues (the GitLab connector), which the agents reach
// through GitLab's MCP server with the same token: the tools of its `work_items` and
// `core` toolsets that read and write issues, their notes and their links, and the account of the
// token — never a tool that creates a project (`save_project`) or touches code (D87).
export const GITLAB_TICKETS: Integration = {
  role: 'tickets',
  fills: ({ tracker }) => tracker === GITLAB_TRACKER_KIND,
  agentConnectorKey: GITLAB_CONNECTOR_KEY,
  tools: {
    read: [
      'get_user',
      'get_work_item',
      'list_work_items',
      'get_work_item_types',
      'search_labels',
      'list_milestones',
    ],
    write: ['save_work_item', 'save_note', 'link_work_items'],
  },
  guide: GITLAB_ISSUES_GUIDE,
};

import type { Integration } from '../../../connectors/integrations/integrations.interface';
import type {
  TrackerSprintState,
  TrackerStatusCategory,
} from '../../../connectors/trackers/trackers.types';
import { GITHUB_CONNECTOR_KEY } from '../github.constants';
import type {
  GitHubAssignment,
  GitHubIssueState,
  GitHubMilestoneRole,
  GitHubMilestoneState,
} from './github-issues.types';

export const GITHUB_TRACKER_KIND = 'github';

// GitHub's guide, the agents' prompt fragment: its file under apps/api/src/providers.
export const GITHUB_ISSUES_GUIDE = 'github/prompts/github.md';

// An issue's key, as the prompts' examples show one.
export const GITHUB_KEY_EXAMPLE = 'acme/shop#12';

// An issue's key: the owner, the repository, its number. The slots of its page are these
// parts, in this order (GITHUB_ISSUE_URL).
export const GITHUB_ISSUE_KEY = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)#(\d+)$/;
// A repository named as a project's Issues repository: owner/name, nothing else.
export const GITHUB_REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export const GITHUB_REPOSITORY_EXAMPLE = 'acme/shop';
// The page of an issue: github.com/<owner>/<repo>/issues/<number>, from the parts of its key.
export const GITHUB_ISSUE_URL = '{1}/{2}/issues/{3}';

// The issues one page of a search answers, and the newest comments read of an issue.
export const GITHUB_ISSUE_PAGE = 100;
export const GITHUB_LATEST_COMMENTS = 20;

// The type of an issue whose organization defines none.
export const GITHUB_DEFAULT_ISSUE_TYPE = 'Issue';

// GitHub's words for an issue's state, as its status is shown.
export const GITHUB_ISSUE_STATUS: Record<GitHubIssueState, string> = {
  OPEN: 'Open',
  CLOSED: 'Closed',
};

// Where an issue is in the work: open and assigned, someone is on it; closed, it is done.
export const GITHUB_STATUS_CATEGORIES: Record<
  GitHubIssueState,
  Record<GitHubAssignment, TrackerStatusCategory>
> = {
  OPEN: { assigned: 'in_progress', unassigned: 'todo' },
  CLOSED: { assigned: 'done', unassigned: 'done' },
};

// A milestone as a sprint: the repository's open one due the soonest is active, the other open
// ones future, the closed ones closed.
export const GITHUB_SPRINT_STATES: Record<
  GitHubMilestoneState,
  Record<GitHubMilestoneRole, TrackerSprintState>
> = {
  OPEN: { active: 'active', other: 'future' },
  CLOSED: { active: 'closed', other: 'closed' },
};

// A comment's author that is no person: an integration (GitHub Actions, an app).
export const GITHUB_BOT_TYPE = 'Bot';

// The Tickets of a project on GitHub Issues (the GitHub connector), which the agents reach
// through GitHub's MCP server with the same token: the issues toolset's tools, never one that
// assigns Copilot or touches code (D87). issue_write and add_issue_comment answer for a pull request
// too: its text, never its code.
export const GITHUB_TICKETS: Integration = {
  role: 'tickets',
  fills: ({ tracker }) => tracker === GITHUB_TRACKER_KIND,
  agentConnectorKey: GITHUB_CONNECTOR_KEY,
  tools: {
    read: [
      'get_me',
      'issue_read',
      'list_issues',
      'search_issues',
      'list_issue_types',
      'list_issue_fields',
      'get_label',
    ],
    write: ['issue_write', 'add_issue_comment', 'update_issue_comment', 'sub_issue_write'],
  },
  guide: GITHUB_ISSUES_GUIDE,
};

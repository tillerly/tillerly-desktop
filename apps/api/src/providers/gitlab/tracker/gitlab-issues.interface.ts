import type { TrackerSprintState } from '../../../connectors/trackers/trackers.types';
import type {
  GitLabAssignment,
  GitLabEpicWorkItem,
  GitLabIssuePayload,
  GitLabIterationPayload,
} from './gitlab-issues.types';

// A rule of an iteration's state as a sprint's: when it holds, by the iteration's dates and today's.
export interface GitLabIterationRule {
  holds(iteration: GitLabIterationPayload, today: string): boolean;
  state: TrackerSprintState;
}

// An issue's key read back: its project's path and its number in it.
export interface GitLabIssueKey {
  project: string;
  iid: number;
}

// A project's path read: the path, its group's — a group and its subgroups — and its own name.
export interface GitLabProjectPath {
  path: string;
  group: string;
  name: string;
}

// The issues one project's read found, and whether GitLab has more.
export interface GitLabIssueSearchRead {
  issues: GitLabIssuePayload[];
  truncated: boolean;
}

// What one project's read came to, in one shape: its issues and whether GitLab has more — none and no
// more when it failed —, and its own failure, null when it was read.
export interface GitLabProjectIssues {
  project: string;
  issues: GitLabIssuePayload[];
  truncated: boolean;
  failure: Error | null;
}

// What one group's read of epics came to: its epics, none when it failed, and its own failure.
export interface GitLabGroupEpics {
  epics: GitLabEpicWorkItem[];
  failure: Error | null;
}

// What one project's issues are read with: its path, its label, and whether the closed ones count.
export interface GitLabIssueSource {
  project: string;
  label: string | null;
  includeDone: boolean;
}

// An epic of a group by its page's parts: its group's path and its number in it.
export interface GitLabEpicRef {
  group: string;
  iid: string;
}

// Who is on an issue, as its ticket says it: their name and id, none for nobody, and whether there
// is someone.
export interface GitLabAssignee {
  name: string | null;
  id: string | null;
  assignment: GitLabAssignment;
}

// The epic an issue is under, as its ticket says it: its key and its title, none for no epic.
export interface GitLabIssueEpic {
  key: string | null;
  summary: string | null;
}

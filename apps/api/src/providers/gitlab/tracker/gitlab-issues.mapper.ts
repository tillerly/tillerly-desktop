import { Injectable } from '@nestjs/common';
import type {
  TrackerComment,
  TrackerTicketDetail,
} from '../../../connectors/trackers/trackers.interface';
import {
  GITLAB_DEFAULT_ISSUE_TYPE,
  GITLAB_ISSUE_STATUS,
  GITLAB_ISSUE_TYPES,
  GITLAB_NO_EPIC,
  GITLAB_STATUS_CATEGORIES,
  GITLAB_UNASSIGNED,
} from './gitlab-issues.constants';
import type {
  GitLabAccountPayload,
  GitLabEpicWorkItem,
  GitLabIssueDetailPayload,
  GitLabIssueNotePayload,
  GitLabIssuePayload,
} from './gitlab-issues.types';
import type { GitLabAssignee, GitLabIssueEpic } from './gitlab-issues.interface';
import { GitLabEpicsUtils } from './utils/gitlab-epics.utils';
import { GitLabIssueKeyUtils } from './utils/gitlab-issue-key.utils';
import { GitLabIterationsUtils } from './utils/gitlab-iterations.utils';
import type {
  TrackerAccount,
  TrackerEpic,
  TrackerTicket,
} from '../../../connectors/trackers/trackers.types';

// What GitLab answers of issues, in the tracker's words: an issue's key is its full
// reference, group/project#12; its epic the group's epic it is under, its sprint its iteration; a
// project's issue is never an epic — an epic is a group's work item —; no priority, no components; its
// weight is its story points.
@Injectable()
export class GitLabIssuesMapper {
  constructor(
    private readonly keys: GitLabIssueKeyUtils,
    private readonly epics: GitLabEpicsUtils,
    private readonly iterations: GitLabIterationsUtils,
  ) {}

  // An issue, its iteration a sprint by today's date.
  toTicket(issue: GitLabIssuePayload, today: string): TrackerTicket {
    const assignee = this.assigneeOf(issue);
    const epic = this.epicOf(issue);
    return {
      key: issue.references.full,
      summary: issue.title,
      status: GITLAB_ISSUE_STATUS[issue.state],
      statusCategory: GITLAB_STATUS_CATEGORIES[issue.state][assignee.assignment],
      issueType: GITLAB_ISSUE_TYPES.get(issue.issue_type) ?? GITLAB_DEFAULT_ISSUE_TYPE,
      isEpic: false,
      priority: null,
      assignee: assignee.name,
      assigneeId: assignee.id,
      labels: issue.labels,
      components: [],
      projectKey: this.keys.projectOf(issue.references.full),
      parentKey: epic.key,
      parentSummary: epic.summary,
      updated: issue.updated_at,
      sprints: this.iterations.sprintsOf(issue.iteration, today),
    };
  }

  // An issue with its description, in markdown as GitLab keeps it, and its weight.
  toTicketDetail(issue: GitLabIssueDetailPayload, today: string): TrackerTicketDetail {
    return {
      ticket: this.toTicket(issue, today),
      description: issue.description,
      storyPoints: issue.weight,
    };
  }

  // A group's epic, by the key an issue's epic has too.
  toEpic(epic: GitLabEpicWorkItem): TrackerEpic {
    return { key: this.epics.keyOfItem(epic), summary: epic.title };
  }

  toAccount(account: GitLabAccountPayload): TrackerAccount {
    return { id: String(account.id), name: account.name };
  }

  // Who is on an issue, the first of its assignees; nobody, GITLAB_UNASSIGNED.
  private assigneeOf(issue: GitLabIssuePayload): GitLabAssignee {
    const [assignee = GITLAB_UNASSIGNED] = issue.assignees.map((account): GitLabAssignee => ({
      name: account.name,
      id: String(account.id),
      assignment: 'assigned',
    }));
    return assignee;
  }

  // The group's epic an issue is under, by its page; none, GITLAB_NO_EPIC.
  private epicOf({ epic }: GitLabIssuePayload): GitLabIssueEpic {
    return epic === null
      ? GITLAB_NO_EPIC
      : { key: this.epics.keyOfUrl(epic.url), summary: epic.title };
  }

  // A note GitLab wrote itself (a label added, a link) is no person's.
  toComment(note: GitLabIssueNotePayload): TrackerComment {
    return {
      id: String(note.id),
      created: note.created_at,
      fromIntegration: note.system,
      author: note.author && String(note.author.id),
    };
  }
}

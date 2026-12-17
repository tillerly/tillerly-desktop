import { Injectable } from '@nestjs/common';
import type {
  TrackerComment,
  TrackerTicketDetail,
} from '../../../connectors/trackers/trackers.interface';
import { GITHUB_BOT_TYPE } from '../github.constants';
import {
  GITHUB_DEFAULT_ISSUE_TYPE,
  GITHUB_ISSUE_STATUS,
  GITHUB_STATUS_CATEGORIES,
} from './github-issues.constants';
import type {
  GitHubAccountPayload,
  GitHubIssueCommentPayload,
  GitHubIssueDetailPayload,
  GitHubIssuePayload,
} from './github-issues.types';
import { GitHubIssueKeyUtils } from './utils/github-issue-key.utils';
import { GitHubMilestonesUtils } from './utils/github-milestones.utils';
import type {
  TrackerAccount,
  TrackerEpic,
  TrackerTicket,
} from '../../../connectors/trackers/trackers.types';

// What GitHub answers of issues, in the tracker's words: an issue's key is
// owner/repo#12, an epic one with sub-issues, its sprint its milestone; no priority, no components,
// no story points.
@Injectable()
export class GitHubIssuesMapper {
  constructor(
    private readonly keys: GitHubIssueKeyUtils,
    private readonly milestones: GitHubMilestonesUtils,
  ) {}

  // An issue, its milestone a sprint by the active milestone of its repository.
  toTicket(issue: GitHubIssuePayload, activeMilestone: number | null): TrackerTicket {
    const assignee = issue.assignees.nodes[0] ?? null;
    return {
      key: this.keys.keyOf(issue.repository.nameWithOwner, issue.number),
      summary: issue.title,
      status: GITHUB_ISSUE_STATUS[issue.state],
      statusCategory:
        GITHUB_STATUS_CATEGORIES[issue.state][assignee === null ? 'unassigned' : 'assigned'],
      issueType: issue.issueType?.name ?? GITHUB_DEFAULT_ISSUE_TYPE,
      isEpic: (issue.subIssuesSummary?.total ?? 0) > 0,
      priority: null,
      assignee: assignee && (assignee.name || assignee.login),
      assigneeId: assignee && this.accountIdOf(assignee),
      labels: (issue.labels?.nodes ?? []).map((label) => label.name),
      components: [],
      projectKey: issue.repository.nameWithOwner,
      parentKey: issue.parent
        ? this.keys.keyOf(issue.parent.repository.nameWithOwner, issue.parent.number)
        : null,
      parentSummary: issue.parent?.title ?? null,
      updated: issue.updatedAt ?? null,
      sprints: issue.milestone ? [this.milestones.sprintOf(issue.milestone, activeMilestone)] : [],
    };
  }

  // An issue with its body, in markdown as GitHub keeps it.
  toTicketDetail(
    issue: GitHubIssueDetailPayload,
    activeMilestone: number | null,
  ): TrackerTicketDetail {
    return {
      ticket: this.toTicket(issue, activeMilestone),
      description: issue.body ?? '',
      storyPoints: null,
    };
  }

  toEpic(issue: GitHubIssuePayload): TrackerEpic {
    return {
      key: this.keys.keyOf(issue.repository.nameWithOwner, issue.number),
      summary: issue.title,
    };
  }

  toAccount(account: GitHubAccountPayload): TrackerAccount {
    return { id: this.accountIdOf(account), name: account.name || account.login };
  }

  // A bot is an integration (GitHub Actions, an app), not a person.
  toComment(comment: GitHubIssueCommentPayload): TrackerComment {
    return {
      id: String(comment.databaseId ?? ''),
      created: comment.createdAt,
      fromIntegration: comment.author?.__typename === GITHUB_BOT_TYPE,
      author: comment.author?.login ?? null,
    };
  }

  // An account's id, which stays when its login is changed; its login when GitHub gives none.
  private accountIdOf(account: GitHubAccountPayload): string {
    return account.databaseId ? String(account.databaseId) : account.login;
  }
}

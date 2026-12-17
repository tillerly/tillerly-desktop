import { Injectable } from '@nestjs/common';
import { AdfUtils } from './utils/adf.utils';
import type {
  TrackerComment,
  TrackerTicketDetail,
} from '../../../connectors/trackers/trackers.interface';
import { JIRA_EPIC_TYPE, JIRA_STATUS_CATEGORY } from './jira.constants';
import type { JiraCommentPayload, JiraIssuePayload, JiraMyselfPayload } from './jira.types';
import { adfNodeSchema, storyPointsValueSchema } from './jira.validators';
import { JiraSprintsUtils } from './utils/jira-sprints.utils';
import type {
  TrackerAccount,
  TrackerEpic,
  TrackerTicket,
} from '../../../connectors/trackers/trackers.types';

// What Jira answers, as the rest of the service reads it: in the words of every tracker.
@Injectable()
export class JiraMapper {
  constructor(
    private readonly sprints: JiraSprintsUtils,
    private readonly adf: AdfUtils,
  ) {}

  toEpic(issue: JiraIssuePayload): TrackerEpic {
    return { key: issue.key, summary: issue.fields.summary ?? '' };
  }

  toTicket(issue: JiraIssuePayload, sprintField: string | null): TrackerTicket {
    return {
      key: issue.key,
      summary: issue.fields.summary ?? '',
      status: issue.fields.status?.name ?? '',
      statusCategory:
        JIRA_STATUS_CATEGORY[issue.fields.status?.statusCategory?.key ?? ''] ?? 'todo',
      issueType: issue.fields.issuetype?.name ?? '',
      isEpic: (issue.fields.issuetype?.name ?? '').toLowerCase() === JIRA_EPIC_TYPE,
      priority: issue.fields.priority?.name ?? null,
      assignee: issue.fields.assignee?.displayName ?? null,
      assigneeId: issue.fields.assignee?.accountId ?? null,
      labels: issue.fields.labels ?? [],
      components: (issue.fields.components ?? []).map((component) => component.name),
      projectKey: issue.fields.project?.key ?? null,
      parentKey: issue.fields.parent?.key ?? null,
      parentSummary: issue.fields.parent?.fields?.summary ?? null,
      updated: issue.fields.updated ?? null,
      sprints: sprintField ? this.sprints.sprintsOf(issue.fields[sprintField]) : [],
    };
  }

  // The description and the story points are fields of the loose payload: each is read by its own
  // schema, and one that does not parse is empty.
  toTicketDetail(
    issue: JiraIssuePayload,
    sprintField: string | null,
    storyPointsField: string | null,
  ): TrackerTicketDetail {
    const description = adfNodeSchema.safeParse(issue.fields.description);
    const storyPoints = storyPointsValueSchema.safeParse(
      storyPointsField === null ? undefined : issue.fields[storyPointsField],
    );
    return {
      ticket: this.toTicket(issue, sprintField),
      description: this.adf.toMarkdown(description.success ? description.data : null),
      storyPoints: storyPoints.success ? storyPoints.data : null,
    };
  }

  toAccount(me: JiraMyselfPayload): TrackerAccount {
    return { id: me.accountId, name: me.displayName ?? 'this account' };
  }

  // atlassian is a person; app is an integration (Jira automation, a bot).
  toComment(comment: JiraCommentPayload): TrackerComment {
    return {
      id: comment.id,
      created: comment.created,
      fromIntegration: comment.author?.accountType === 'app',
      author: comment.author?.accountId ?? null,
    };
  }
}

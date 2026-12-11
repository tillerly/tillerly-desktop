import type { z } from 'zod';
import type {
  commentSchema,
  gitHubIssueStateSchema,
  gitHubMilestoneStateSchema,
  issueDetailSchema,
  issueSchema,
  milestoneSchema,
  openMilestoneSchema,
  viewerDataSchema,
} from './github-issues.validators';

export type GitHubIssuePayload = z.infer<typeof issueSchema>;

export type GitHubIssueDetailPayload = z.infer<typeof issueDetailSchema>;

export type GitHubIssueState = z.infer<typeof gitHubIssueStateSchema>;

export type GitHubMilestonePayload = z.infer<typeof milestoneSchema>;

export type GitHubMilestoneState = z.infer<typeof gitHubMilestoneStateSchema>;

export type GitHubOpenMilestone = z.infer<typeof openMilestoneSchema>;

export type GitHubIssueCommentPayload = z.infer<typeof commentSchema>;

// The token's account, an assignee: a user, a bot or an organization.
export type GitHubAccountPayload = z.infer<typeof viewerDataSchema>['viewer'];

// Whether an open issue has someone on it.
export type GitHubAssignment = 'assigned' | 'unassigned';

// Whether a milestone is its repository's active sprint.
export type GitHubMilestoneRole = 'active' | 'other';

// The active milestone of each repository read, by its owner/name: the open one due the soonest,
// null when none of them has a due date.
export type ActiveMilestones = ReadonlyMap<string, number | null>;

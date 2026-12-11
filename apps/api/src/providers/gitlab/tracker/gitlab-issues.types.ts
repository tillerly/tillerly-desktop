import type { z } from 'zod';
import type {
  epicWorkItemSchema,
  gitLabIssueStateSchema,
  issueDetailSchema,
  issueNoteSchema,
  issueSchema,
  issuesUserSchema,
  iterationSchema,
} from './gitlab-issues.validators';

export type GitLabIssuePayload = z.infer<typeof issueSchema>;

export type GitLabIssueDetailPayload = z.infer<typeof issueDetailSchema>;

export type GitLabIssueState = z.infer<typeof gitLabIssueStateSchema>;

export type GitLabIterationPayload = z.infer<typeof iterationSchema>;

export type GitLabIssueNotePayload = z.infer<typeof issueNoteSchema>;

export type GitLabAccountPayload = z.infer<typeof issuesUserSchema>;

export type GitLabEpicWorkItem = z.infer<typeof epicWorkItemSchema>;

// Whether an open issue has someone on it.
export type GitLabAssignment = 'assigned' | 'unassigned';

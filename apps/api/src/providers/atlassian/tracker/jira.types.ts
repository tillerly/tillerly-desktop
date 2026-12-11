import type { z } from 'zod';
import type {
  adfNodeSchema,
  commentsPageSchema,
  issueSchema,
  myselfSchema,
} from './jira.validators';

export type JiraIssuePayload = z.infer<typeof issueSchema>;

export type JiraMethod = 'GET' | 'POST';

export type JiraCommentPayload = z.infer<typeof commentsPageSchema>['comments'][number];

export type JiraMyselfPayload = z.infer<typeof myselfSchema>;

export type AdfNode = z.infer<typeof adfNodeSchema>;

// How a node of a document is written as markdown, at its depth in a list.
export type AdfRender = (node: AdfNode, depth: number) => string;

import type { z } from 'zod';
import type {
  branchSchema,
  conversationCommentSchema,
  gitHubPullRequestStateSchema,
  pullRequestSchema,
  repositorySchema,
  reviewSchema,
  reviewThreadSchema,
  threadCommentSchema,
} from './github.validators';

export type GitHubPullRequestPayload = z.infer<typeof pullRequestSchema>;

export type GitHubPullRequestState = z.infer<typeof gitHubPullRequestStateSchema>;

export type GitHubRepositoryPayload = z.infer<typeof repositorySchema>;

export type GitHubBranchPayload = z.infer<typeof branchSchema>;

export type GitHubConversationComment = z.infer<typeof conversationCommentSchema>;

export type GitHubReview = z.infer<typeof reviewSchema>;

export type GitHubReviewThread = z.infer<typeof reviewThreadSchema>;

export type GitHubThreadComment = z.infer<typeof threadCommentSchema>;

// The author of a pull request or a comment.
export type GitHubActorPayload = GitHubPullRequestPayload['author'];

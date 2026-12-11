import type { z } from 'zod';
import type {
  bitbucketPullRequestStateSchema,
  branchRefSchema,
  commentSchema,
  pullRequestSchema,
  refusalSchema,
  repositorySchema,
} from './bitbucket.validators';

export type BitbucketPullRequestPayload = z.infer<typeof pullRequestSchema>;

export type BitbucketPullRequestState = z.infer<typeof bitbucketPullRequestStateSchema>;

export type BitbucketRepositoryPayload = z.infer<typeof repositorySchema>;

export type BitbucketBranchPayload = z.infer<typeof branchRefSchema>;

export type BitbucketCommentPayload = z.infer<typeof commentSchema>;

export type BitbucketRefusal = z.infer<typeof refusalSchema>;

export type BitbucketPage<T> = { values: T[]; next?: string };

// The author of a pull request or a comment.
export type BitbucketUserPayload = BitbucketPullRequestPayload['author'];

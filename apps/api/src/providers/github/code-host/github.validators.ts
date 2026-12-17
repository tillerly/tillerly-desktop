import { z } from 'zod';

// What GitHub's GraphQL API answers, read at the edge: only the fields the service uses.

// A user or a bot, as its type says: the login names them, and the id stays when the login is changed.
const actorSchema = z
  .object({
    __typename: z.string().nullish(),
    login: z.string(),
    databaseId: z.number().nullish(),
  })
  .nullish();

// GitHub's words for a pull request's state, which its mapper translates into the domain's.
export const gitHubPullRequestStateSchema = z.enum(['OPEN', 'CLOSED', 'MERGED']);

export const pullRequestSchema = z.object({
  number: z.number(),
  title: z.string(),
  state: gitHubPullRequestStateSchema,
  // Whether its branch is another repository's: a fork's.
  isCrossRepository: z.boolean().nullish(),
  headRefName: z.string().nullish(),
  baseRefName: z.string().nullish(),
  headRefOid: z.string().nullish(),
  author: actorSchema,
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  mergeCommit: z.object({ oid: z.string() }).nullish(),
});

const pullRequestsSchema = z.object({ nodes: z.array(pullRequestSchema) });

const pageInfoSchema = z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullish() });

export const pullRequestPageSchema = pullRequestsSchema.extend({ pageInfo: pageInfoSchema });

// A repository, read to import it: its slug is its nameWithOwner.
export const repositorySchema = z.object({
  nameWithOwner: z.string(),
  name: z.string(),
  updatedAt: z.string().nullish(),
  defaultBranchRef: z.object({ name: z.string() }).nullish(),
});

export const branchSchema = z.object({
  name: z.string(),
  target: z.object({ committedDate: z.string().optional() }).nullish(),
});

const commentSchema = z.object({
  databaseId: z.number().nullish(),
  body: z.string(),
  createdAt: z.string(),
  author: actorSchema,
});

// A comment, and when it was published: a review's are created pending, published on its submission.
export const conversationCommentSchema = commentSchema.extend({
  publishedAt: z.string().nullish(),
  isMinimized: z.boolean().optional(),
});

export const reviewSchema = commentSchema.extend({ submittedAt: z.string().nullish() });

export const threadCommentSchema = commentSchema.extend({
  publishedAt: z.string().nullish(),
  isMinimized: z.boolean().optional(),
  path: z.string().nullish(),
  line: z.number().nullish(),
  startLine: z.number().nullish(),
  originalLine: z.number().nullish(),
  replyTo: z.object({ databaseId: z.number().nullish() }).nullish(),
});

export const reviewThreadSchema = z.object({
  isResolved: z.boolean(),
  comments: z.object({ nodes: z.array(threadCommentSchema) }),
});

// The data of each query, each repository null when GitHub does not show it to the token.
export const viewerDataSchema = z.object({
  viewer: z.object({ login: z.string(), databaseId: z.number().nullish() }),
});

export const repositoriesDataSchema = z.object({
  viewer: z.object({
    repositories: z.object({ nodes: z.array(repositorySchema), pageInfo: pageInfoSchema }),
  }),
});

export const repositoryDataSchema = z.object({ repository: repositorySchema.nullable() });

export const branchesDataSchema = z.object({
  repository: z
    .object({
      refs: z.object({ nodes: z.array(branchSchema), pageInfo: pageInfoSchema }).nullable(),
    })
    .nullable(),
});

export const branchDataSchema = z.object({
  repository: z.object({ ref: z.object({ name: z.string() }).nullable() }).nullable(),
});

// A page of the pull requests of one repository: of a branch, or its open ones.
export const pullRequestPageDataSchema = z.object({
  repository: z.object({ pullRequests: pullRequestPageSchema }).nullable(),
});

// The pull requests that go to a branch.
export const pullRequestsDataSchema = z.object({
  repository: z.object({ pullRequests: pullRequestsSchema }).nullable(),
});

export const pullRequestDataSchema = z.object({
  repository: z.object({ pullRequest: pullRequestSchema.nullable() }).nullable(),
});

export const commitDataSchema = z.object({
  repository: z.object({ object: z.object({ oid: z.string() }).nullable() }).nullable(),
});

export const accessDataSchema = viewerDataSchema.extend({
  repository: z
    .object({
      isPrivate: z.boolean().nullish(),
      pullRequests: z.object({ totalCount: z.number() }),
    })
    .nullable(),
});

export const commentsDataSchema = z.object({
  repository: z
    .object({
      isPrivate: z.boolean().nullish(),
      pullRequest: z
        .object({
          comments: z.object({ nodes: z.array(conversationCommentSchema) }),
          reviews: z.object({ nodes: z.array(reviewSchema) }),
          reviewThreads: z.object({ nodes: z.array(reviewThreadSchema) }),
        })
        .nullable(),
    })
    .nullable(),
});

// The open pull requests of several repositories, by alias (r0, r1…).
export const openPullRequestsDataSchema = z.record(
  z.string(),
  z.object({ pullRequests: pullRequestPageSchema }).nullable(),
);

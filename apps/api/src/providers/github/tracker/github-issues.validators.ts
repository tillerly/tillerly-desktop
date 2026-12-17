import { z } from 'zod';

// What GitHub's GraphQL API answers of issues, read at the edge: only the fields the tracker uses.

const repositoryRefSchema = z.object({ nameWithOwner: z.string() });

// An assignee, or a comment's author: a user, a bot or an organization.
const actorSchema = z.object({
  login: z.string(),
  databaseId: z.number().nullish(),
  name: z.string().nullish(),
});

export const gitHubIssueStateSchema = z.enum(['OPEN', 'CLOSED']);

export const gitHubMilestoneStateSchema = z.enum(['OPEN', 'CLOSED']);

export const milestoneSchema = z.object({
  number: z.number(),
  title: z.string(),
  state: gitHubMilestoneStateSchema,
  dueOn: z.string().nullish(),
});

// The open milestones of a repository, to know which is its active sprint.
export const openMilestoneSchema = z.object({ number: z.number(), dueOn: z.string().nullish() });

export const issueSchema = z.object({
  number: z.number(),
  title: z.string(),
  state: gitHubIssueStateSchema,
  updatedAt: z.string().nullish(),
  repository: repositoryRefSchema,
  issueType: z.object({ name: z.string() }).nullish(),
  assignees: z.object({ nodes: z.array(actorSchema) }),
  labels: z.object({ nodes: z.array(z.object({ name: z.string() })) }).nullish(),
  milestone: milestoneSchema.nullish(),
  parent: z
    .object({ number: z.number(), title: z.string(), repository: repositoryRefSchema })
    .nullish(),
  subIssuesSummary: z.object({ total: z.number() }).nullish(),
});

// An issue with what a plan imports of it: its body, in markdown.
export const issueDetailSchema = issueSchema.extend({ body: z.string().nullish() });

const pageInfoSchema = z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullish() });

const milestonesSchema = z.object({ nodes: z.array(openMilestoneSchema) });

// A search answers issues and pull requests alike: a node that is no issue reads as null.
export const searchDataSchema = z.object({
  search: z.object({
    pageInfo: pageInfoSchema,
    nodes: z.array(issueSchema.nullable().catch(null)),
  }),
});

export const milestonesDataSchema = z.object({
  repository: z.object({ milestones: milestonesSchema }).nullable(),
});

export const issueDataSchema = z.object({
  repository: z
    .object({ issue: issueDetailSchema.nullable(), milestones: milestonesSchema })
    .nullable(),
});

export const commentSchema = z.object({
  databaseId: z.number().nullish(),
  createdAt: z.string(),
  author: z.object({ __typename: z.string(), login: z.string() }).nullish(),
});

export const commentsDataSchema = z.object({
  repository: z
    .object({
      issue: z.object({ comments: z.object({ nodes: z.array(commentSchema) }) }).nullable(),
    })
    .nullable(),
});

export const viewerDataSchema = z.object({ viewer: actorSchema });

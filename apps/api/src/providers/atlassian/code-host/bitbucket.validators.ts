import { z } from 'zod';
import { stringArraySchema } from '../../../common/common.validators';

// What Bitbucket Cloud answers, read at the edge: only the fields the service uses.

// The repository of a branch of a pull request: null when it is gone, as a fork deleted since.
const branchRepositorySchema = z.object({ full_name: z.string() }).nullish();

const branchSchema = z
  .object({
    branch: z.object({ name: z.string() }).optional(),
    repository: branchRepositorySchema,
  })
  .optional();

// The source of a pull request: its branch and its repository, and the commit at its head (Bitbucket
// abbreviates it).
const sourceSchema = z
  .object({
    branch: z.object({ name: z.string() }).optional(),
    repository: branchRepositorySchema,
    commit: z.object({ hash: z.string() }).nullish(),
  })
  .optional();

const userSchema = z
  .object({
    display_name: z.string().optional(),
    uuid: z.string().optional(),
    account_id: z.string().optional(),
  })
  .nullish();

// Bitbucket's words for a pull request's state, which its mapper translates into the domain's.
export const bitbucketPullRequestStateSchema = z.enum(['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']);

export const pullRequestSchema = z.object({
  id: z.number(),
  title: z.string(),
  state: bitbucketPullRequestStateSchema,
  source: sourceSchema,
  destination: branchSchema,
  author: userSchema,
  created_on: z.string().optional(),
  updated_on: z.string().optional(),
  merge_commit: z.object({ hash: z.string() }).nullish(),
});

// A repository, read to import it: its HTTPS clone URL and its name are built from its full name;
// its `name` is the one shown on Bitbucket, which may hold capitals and spaces, and is not read.
export const repositorySchema = z.object({
  full_name: z.string(),
  mainbranch: z.object({ name: z.string() }).nullish(),
  updated_on: z.string().optional(),
  is_private: z.boolean().optional(),
});

// A branch of a repository, read to choose a project's base branch (D120): its name, and the date of
// the commit at its tip.
export const branchRefSchema = z.object({
  name: z.string(),
  target: z.object({ date: z.string().optional() }).nullish(),
});

// A commit, read to turn the abbreviated hash of a pull request into the full one.
export const commitSchema = z.object({ hash: z.string() });

export const commentSchema = z.object({
  id: z.number(),
  content: z.object({ raw: z.string().optional() }).optional(),
  user: userSchema,
  created_on: z.string().optional(),
  deleted: z.boolean().optional(),
  // Only whether it is there matters: a resolved comment is not read again.
  resolution: z.unknown().optional(),
  inline: z
    .object({ path: z.string().optional(), from: z.number().nullish(), to: z.number().nullish() })
    .nullish(),
  parent: z.object({ id: z.number() }).nullish(),
});

export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.object({ values: z.array(item), next: z.string().optional() });

export const currentUserSchema = z.object({
  uuid: z.string().optional(),
  account_id: z.string().optional(),
});

// Whatever answers a check: only that it answered matters.
export const anyAnswerSchema = z.unknown();

// Why Bitbucket answered 403.
export const refusalSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    detail: z
      .union([
        z.string(),
        z.object({ required: stringArraySchema.optional(), granted: stringArraySchema.optional() }),
      ])
      .optional(),
  }),
});

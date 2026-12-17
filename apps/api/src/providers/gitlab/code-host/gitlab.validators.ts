import { z } from 'zod';
import { orEmpty, orFalse, orNull } from '../gitlab.validators';

// What gitlab.com's REST API answers, read at the edge: only the fields the service uses. What GitLab
// may leave out or answer null is settled here, once: null, empty or not set.

const userSchema = orNull(
  z.object({
    id: orNull(z.number()),
    username: orNull(z.string()),
    name: orNull(z.string()),
  }),
);

// GitLab's words for a merge request's state, which its mapper translates into the domain's.
export const gitLabMergeRequestStateSchema = z.enum(['opened', 'closed', 'locked', 'merged']);

// A merge request: its `iid` is its number in its project, the one its page and its paths take.
export const mergeRequestSchema = z.object({
  iid: z.number(),
  title: z.string(),
  state: gitLabMergeRequestStateSchema,
  source_branch: orNull(z.string()),
  target_branch: orNull(z.string()),
  // The projects of the two branches: one project's own merge request has the same; a fork's has not,
  // and one whose fork was deleted names none.
  source_project_id: orNull(z.number()),
  target_project_id: orNull(z.number()),
  author: userSchema,
  created_at: orNull(z.string()),
  updated_at: orNull(z.string()),
  merge_commit_sha: orNull(z.string()),
  squash_commit_sha: orNull(z.string()),
  // The commit at the head of the source branch.
  sha: orNull(z.string()),
});

export const mergeRequestsSchema = z.array(mergeRequestSchema);

// A project, read to import it: its path with its groups is its slug, and its HTTPS clone URL and its
// name are built from it; its `name` is the one shown on GitLab, which may hold capitals and
// spaces, and is not read.
export const projectSchema = z.object({
  path_with_namespace: z.string(),
  default_branch: orNull(z.string()),
  last_activity_at: orNull(z.string()),
});

export const projectsSchema = z.array(projectSchema);

// A branch of a project, read to choose a project's base branch (D120): its name, and the date of the
// commit at its tip.
export const branchSchema = z.object({
  name: z.string(),
  commit: orNull(z.object({ committed_date: orNull(z.string()) })),
});

export const branchesSchema = z.array(branchSchema);

// A commit, read to turn an abbreviated hash into the full one.
export const commitSchema = z.object({ id: z.string() });

// A note of a discussion of a merge request: a comment, a reply, or what GitLab wrote itself
// (`system`: a commit added, an approval). `resolvable` and `resolved` say its thread's.
export const noteSchema = z.object({
  id: z.number(),
  body: orEmpty,
  author: userSchema,
  created_at: orNull(z.string()),
  system: orFalse,
  resolvable: orFalse,
  resolved: orFalse,
  // Where a note on the diff is: its file, before or after the change, and its line on each side.
  position: orNull(
    z.object({
      new_path: orNull(z.string()),
      old_path: orNull(z.string()),
      new_line: orNull(z.number()),
      old_line: orNull(z.number()),
    }),
  ),
});

// A discussion: one note alone, or a thread whose first note the others answer.
export const discussionSchema = z.object({ notes: z.array(noteSchema) });

export const discussionsSchema = z.array(discussionSchema);

// The token's account.
export const currentUserSchema = z.object({ id: z.number(), username: z.string() });

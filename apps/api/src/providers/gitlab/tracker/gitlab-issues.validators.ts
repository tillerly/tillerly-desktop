import { z } from 'zod';
import { orEmpty, orNull } from '../gitlab.validators';
import { GITLAB_DEFAULT_ISSUE_TYPE_KEY } from './gitlab-issues.constants';

// What gitlab.com's API answers of issues, read at the edge: only the fields the tracker uses. What
// GitLab may leave out or answer null is settled here, once — null, or the value it stands for —, so
// that no reader of a payload asks again whether a field is there.

// An account: its name is its display name, or its username when it has none.
const accountSchema = z
  .object({ id: z.number(), username: z.string(), name: orNull(z.string()) })
  .transform(({ id, username, name }) => ({ id, username, name: name || username }));

// GitLab's words for an issue's state.
export const gitLabIssueStateSchema = z.enum(['opened', 'closed']);

// An iteration, the sprint of an issue on Premium and Ultimate: its dates say whether it is
// current, upcoming or past; its title may be none, for an iteration its cadence made.
export const iterationSchema = z.object({
  id: z.number(),
  title: orNull(z.string()),
  start_date: z.string(),
  due_date: z.string(),
});

// The epic of an issue on Premium and Ultimate: its group's epic, by its page.
export const issueEpicSchema = z.object({
  iid: z.number(),
  title: z.string(),
  url: z.string(),
});

// An issue: its `iid` is its number in its project; `references.full` its key.
export const issueSchema = z.object({
  iid: z.number(),
  title: z.string(),
  state: gitLabIssueStateSchema,
  labels: z.array(z.string()),
  assignees: z.array(accountSchema),
  issue_type: z
    .string()
    .nullish()
    .transform((type) => type ?? GITLAB_DEFAULT_ISSUE_TYPE_KEY),
  references: z.object({ full: z.string() }),
  updated_at: orNull(z.string()),
  iteration: orNull(iterationSchema),
  epic: orNull(issueEpicSchema),
});

export const issuesSchema = z.array(issueSchema);

// An issue with its description and its weight, GitLab's estimate (Premium and Ultimate).
export const issueDetailSchema = issueSchema.extend({
  description: orEmpty,
  weight: orNull(z.number()),
});

// A note of an issue: a comment, or what GitLab wrote itself (`system`: a label added, a link).
export const issueNoteSchema = z.object({
  id: z.number(),
  created_at: z.string(),
  system: z.boolean(),
  author: orNull(z.object({ id: z.number() })),
});

export const issueNotesSchema = z.array(issueNoteSchema);

// The token's account.
export const issuesUserSchema = accountSchema;

// A group's epic, as a work item of type Epic: its number in its group, its group, and when it
// was last updated — a date and its time, refused when it is not one —, by which the epics of several
// groups are ordered.
export const epicWorkItemSchema = z.object({
  iid: z.string(),
  title: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
  namespace: z.object({ fullPath: z.string() }),
});

// The data of GITLAB_EPICS_QUERY: the group's epics, none when GitLab answers no group — one the
// token may not read, a tier with no epics.
export const epicsDataSchema = z
  .object({
    group: z.object({ workItems: z.object({ nodes: z.array(epicWorkItemSchema) }) }).nullable(),
  })
  .transform(({ group }) => group?.workItems.nodes ?? []);

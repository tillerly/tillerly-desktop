import { z } from 'zod';

// What Jira Cloud answers, read at the edge: only the fields the service uses.

const named = z.object({ name: z.string() }).nullish();

export const issueSchema = z.object({
  key: z.string(),
  // Loose: the sprint field has the id of the site, read by the mapper of the issue.
  fields: z.looseObject({
    summary: z.string().nullish(),
    status: z
      .object({ name: z.string(), statusCategory: z.object({ key: z.string() }).optional() })
      .nullish(),
    issuetype: named,
    priority: named,
    assignee: z
      .object({ accountId: z.string().optional(), displayName: z.string().optional() })
      .nullish(),
    labels: z.array(z.string()).nullish(),
    components: z.array(z.object({ name: z.string() })).nullish(),
    project: z.object({ key: z.string() }).nullish(),
    parent: z
      .object({ key: z.string(), fields: z.object({ summary: z.string().optional() }).optional() })
      .nullish(),
    updated: z.string().nullish(),
  }),
});

export const searchPageSchema = z.object({
  issues: z.array(issueSchema),
  nextPageToken: z.string().nullish(),
  isLast: z.boolean().optional(),
});

export const commentsPageSchema = z.object({
  comments: z.array(
    z.object({
      id: z.string(),
      created: z.string(),
      author: z
        .object({ accountId: z.string().optional(), accountType: z.string().optional() })
        .nullish(),
    }),
  ),
});

export const myselfSchema = z.object({ accountId: z.string(), displayName: z.string().optional() });

// The fields of the site: which one is the sprint field, when Jira Software is there, and which one
// holds the story points.
export const fieldsSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string().optional(),
    schema: z.object({ custom: z.string().optional() }).nullish(),
  }),
);

// The fields the sprint field of a ticket may hold: its value is read as it comes.
export const anyFieldSchema = z.unknown();

export const sprintsSchema = z.array(
  z.object({ id: z.number(), name: z.string(), state: z.string() }),
);

// A node of the Atlassian Document Format a description is written in: only what becomes markdown.
export const adfNodeSchema = z.object({
  type: z.string(),
  text: z.string().optional(),
  attrs: z
    .object({
      href: z.string().optional(),
      level: z.number().optional(),
      language: z.string().nullish(),
      text: z.string().optional(),
    })
    .optional(),
  marks: z
    .array(
      z.object({ type: z.string(), attrs: z.object({ href: z.string().optional() }).optional() }),
    )
    .optional(),
  get content() {
    return z.array(adfNodeSchema).optional();
  },
});

// The story points of a ticket: a number field of the site, with its own id.
export const storyPointsValueSchema = z.number();

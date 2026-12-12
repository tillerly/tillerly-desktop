import { z } from 'zod';

// The tracker a project's tickets live in: the kind its plug-in's TicketTracker adapter names, a key
// of the catalogue. The domain lists none: a kind no plug-in brings is refused where it is
// written (TicketTrackersService.kindRefusalOf), and read as no tracker.
export const ticketTrackerSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,30}$/, 'lowercase letters, digits and dashes');

// Where a ticket is in its work, whichever tracker holds it.
export const trackerStatusCategorySchema = z.enum(['todo', 'in_progress', 'done']);

// Where a sprint (an iteration, a milestone) is in time.
export const trackerSprintStateSchema = z.enum(['active', 'future', 'closed']);

// An epic of a tracker, as a plan chooses it: what the tracker groups tickets under, whatever it
// calls it.
export const trackerEpicSchema = z.object({
  key: z.string(),
  summary: z.string(),
});

// A tracker as a column stores it: a kind the code no longer reads is no tracker.
export const storedTrackerSchema = ticketTrackerSchema.nullable().catch(null);

// A site of a tracker that could not be read: the others are still listed.
export const trackerSiteFailureSchema = z.object({
  tracker: ticketTrackerSchema,
  siteUrl: z.string(),
  message: z.string(),
});

// A sprint, an iteration or a milestone a ticket is planned in.
export const trackerSprintSchema = z.object({
  id: z.number(),
  name: z.string(),
  state: trackerSprintStateSchema,
});

// A ticket, as every tracker tells it.
export const trackerTicketSchema = z.object({
  key: z.string(),
  summary: z.string(),
  // The tracker's own name of its status, and where that status is in the work.
  status: z.string(),
  statusCategory: trackerStatusCategorySchema,
  issueType: z.string(),
  priority: z.string().nullable(),
  assignee: z.string().nullable(),
  assigneeId: z.string().nullable(),
  labels: z.array(z.string()),
  components: z.array(z.string()),
  // The project of the tracker it is in: its project key.
  projectKey: z.string().nullable(),
  // An epic: what the tracker groups tickets under, as its adapter decides — Jira's type Epic, an
  // issue of GitHub with sub-issues. An epic is not started in the Builder.
  isEpic: z.boolean(),
  // The epic (or the parent) the ticket belongs to.
  parentKey: z.string().nullable(),
  parentSummary: z.string().nullable(),
  updated: z.string().nullable(),
  sprints: z.array(trackerSprintSchema),
});

// The account of a tracker's credential: "me" in the filters of the dashboard.
export const trackerAccountSchema = z.object({
  id: z.string(),
  name: z.string(),
});

// Where a ticket is on its site, for the dashboard to link its key: a page with TICKET_KEY_SLOT where
// the whole key goes, or, with a key pattern, the slots {1}, {2}… where the parts it captures go — a
// key such as owner/repo#12 is not one segment of its page's path. Each part is written URL-encoded
// a path segment at a time — a project's path with its groups stays a path —; a key the pattern
// does not match has no link.
export const ticketUrlTemplateSchema = z.object({
  template: z.string(),
  keyPattern: z.string().nullable(),
});

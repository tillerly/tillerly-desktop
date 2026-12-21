import { z } from 'zod';
import { booleanFlagSchema } from '../../common/common.validators';
import {
  trackerSiteFailureSchema,
  trackerSprintSchema,
  trackerTicketSchema,
  trackerAccountSchema,
  ticketTrackerSchema,
  ticketUrlTemplateSchema,
} from '../../connectors/trackers/trackers.validators';
import { ticketStatusSchema, followUpKindSchema } from '../../work/work.validators';
import { codeHostRefSchema } from '../../connectors/code-hosts/code-hosts.validators';

// Why an enabled project lists no ticket: noTickets, it has no Tickets connector; noSite, its
// Tickets connector has no site URL yet; readsNoTicket, its site was read whole and its filter
// read none of its tickets — a mistyped label most often (D132).
export const unconfiguredReasonSchema = z.enum([
  'noTickets',
  'noSite',
  'noTicketsKey',
  'badTicketsKey',
  'notRead',
  'readsNoTicket',
]);

// The tickets of the enabled projects: open ones, or every one with includeDone.
export const projectTicketsQuerySchema = z.object({ includeDone: booleanFlagSchema.optional() });

// The site of a tracker a ticket is read on.
export const ticketSiteSchema = z.object({
  tracker: ticketTrackerSchema,
  siteUrl: z.string(),
});

// One search of a tracker's site: the tickets of every project read there.
export const ticketSourceQuerySchema = ticketSiteSchema.extend({
  query: z.string(),
});

// The site a ticket was read on, with the page of a ticket there (the slots of its key), as its
// tracker answers it: the dashboard links the key there.
export const ticketSiteViewSchema = ticketSiteSchema.extend({
  ticketUrlTemplate: ticketUrlTemplateSchema.nullable(),
});

// --- The tickets of the member's projects: the list Start is made from ----------------------------

// A project Start can put a ticket in: an enabled one whose Tickets connector is on the ticket's site
// and its tracker's project (D132). read: its Tickets filter reads the ticket too — its label, when
// it has one, is on the ticket —, which the Repository and Code host filters of the list go by.
// codeHost: the code host of its repository, null for one the service knows none of.
export const projectTicketRepositorySchema = z.object({
  id: z.string(),
  name: z.string(),
  read: z.boolean(),
  codeHost: codeHostRefSchema.nullable(),
});

// A ticket of an enabled project, with what the service knows of it.
export const projectTicketViewSchema = trackerTicketSchema
  .omit({ parentKey: true, parentSummary: true })
  .extend({
    // Where it was read: its key links to it there.
    site: ticketSiteViewSchema,
    epicKey: z.string().nullable(),
    epicSummary: z.string().nullable(),
    // The sprint the ticket is in now; sprints lists every sprint it was in.
    sprint: trackerSprintSchema.nullable(),
    // The projects it can start in, those whose Tickets filter reads it first (D132): Start puts it in
    // one of them.
    repositories: z.array(projectTicketRepositorySchema),
    // The new ticket branch it starts on when no existing branch is chosen (D136): Start says it.
    newBranch: z.string(),
    plan: z
      .object({
        id: z.string(),
        title: z.string(),
        position: z.number(),
        projectName: z.string(),
      })
      .nullable(),
    // The Builder ticket, when the ticket is in the Builder.
    builder: z
      .object({
        id: z.string(),
      })
      .nullable(),
    // The resolver ticket, when a resolver holds or held it.
    tracked: z
      .object({
        id: z.string(),
        projectId: z.string(),
        projectName: z.string(),
        slot: z.number(),
        status: ticketStatusSchema,
        pullRequestId: z.number().nullable(),
        // What Resume starts on it now (TicketView.resumeAs); null when it cannot be resumed.
        resumeAs: followUpKindSchema.nullable(),
      })
      .nullable(),
  });

// The viewer's account on a site of a tracker: whose its credential is there.
export const siteAccountSchema = ticketSiteSchema.extend({
  account: trackerAccountSchema.nullable(),
});

// An enabled project whose Tickets list nothing, and why: it has no Tickets connector (noTickets),
// its connector has no site URL yet (noSite), its Tickets name no tracker's project and its
// tracker reads none for its repository (noTicketsKey), they name one of another shape than its
// tracker's (badTicketsKey), its tracker refused its own read — a repository it does not show the
// token — while the site answered (notRead), or its filter read no ticket on a site read whole
// (readsNoTicket, D132).
export const unconfiguredProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  reason: unconfiguredReasonSchema,
  // What its Tickets connector reads its tickets in, as its plug-in names it (ConnectorGuidance
  // .ticketsKey): a project key, an Issues repository; null for a connector a human added, or none.
  ticketsKey: z.string().nullable(),
});

// A site of a tracker that could not be read, and why.
// The tickets of the enabled projects, each read with its Tickets filter: the member's work.
export const projectTicketsViewSchema = z.object({
  queries: z.array(ticketSourceQuerySchema),
  tickets: z.array(projectTicketViewSchema),
  // A tracker has more tickets than the list: the most recently updated are listed.
  truncated: z.boolean(),
  // The account of the viewer's credential on each site read, for "assigned to me": a ticket is the
  // viewer's when it is assigned to their account on the site it was read on. null for a site that
  // did not say whose its credential is.
  accounts: z.array(siteAccountSchema),
  unconfigured: z.array(unconfiguredProjectSchema),
  // The sites that could not be read: their tickets are missing from the list.
  failures: z.array(trackerSiteFailureSchema),
});

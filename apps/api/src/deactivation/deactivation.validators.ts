import { z } from 'zod';

// A Builder ticket of the member still active: its page is where it is cancelled, or its plan
// reassigned.
const liveBuilderTicketViewSchema = z.object({
  id: z.string(),
  key: z.string(),
  summary: z.string(),
});

// A plan of Plans the member is implementing: one of its tickets is an active Builder ticket of
// theirs (D80). Its page offers Reassign.
export const livePlanViewSchema = z.object({
  id: z.string(),
  title: z.string(),
});

// A session of the member queued or running, named as its log names it ("Resolver 2"), with the
// ticket it is on.
const liveSessionViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  ticketKey: z.string().nullable(),
});

// What keeps a member from being deactivated: their live work, each kind as an admin can reach
// it — the Builder tickets, plans and sessions by link; their resolvers' tickets and the items that
// wait for them, which only they see, by count.
export const liveWorkViewSchema = z.object({
  builderTickets: z.array(liveBuilderTicketViewSchema),
  plans: z.array(livePlanViewSchema),
  sessions: z.array(liveSessionViewSchema),
  openTickets: z.number(),
  openHumanActions: z.number(),
});

// What the dialog of Deactivate reads when it opens (GET /api/members/:id/deactivation): the member,
// what keeps them, and whether it does — the rule the write applies, so the dialog states none.
export const deactivationViewSchema = z.object({
  member: z.object({
    id: z.string(),
    name: z.string(),
  }),
  liveWork: liveWorkViewSchema,
  blocked: z.boolean(),
});

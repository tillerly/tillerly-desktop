import { z } from 'zod';

// The member a plan moves to, with everything open of it (D59): an id, as long as one can be.
export const reassignBodySchema = z.object({ memberId: z.string().min(1).max(64) });

// What moves with a plan to another member, counted for its dialog (D59): its active Builder
// tickets, its open resolvers' tickets and human actions, its queued sessions.
export const reassignMovesViewSchema = z.object({
  builderTickets: z.number(),
  deliveryTickets: z.number(),
  humanActions: z.number(),
  queuedSessions: z.number(),
});

// A member a plan can be reassigned to: the teams that let them take it, whether their Runner
// is connected (offline is said, never refused), and the repositories of the plan they have no project
// of — none for one who can take it.
export const assigneeViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  teams: z.array(z.string()),
  runnerOnline: z.boolean(),
  missingRepositories: z.array(z.string()),
});

// What the dialog of Reassign reads when it opens: the plan, what moves, whether a session of
// it is running (which refuses it), and who can take it.
export const planAssigneesViewSchema = z.object({
  title: z.string(),
  moves: reassignMovesViewSchema,
  running: z.boolean(),
  assignees: z.array(assigneeViewSchema),
});

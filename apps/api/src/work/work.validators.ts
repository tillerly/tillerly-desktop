import { z } from 'zod';
import { targetSourceSchema } from '../runs/runs.validators';
import { booleanFlagSchema, pageQuerySchema } from '../common/common.validators';
import { ticketBranchSchema } from '@tillerly/runner/protocol/work/work.validators';
import { slotQuerySchema } from '@tillerly/runner/protocol/actors/actors.validators';
import { runStatusSchema } from '@tillerly/runner/protocol/runs/runs.validators';

export const ticketStatusSchema = z.enum([
  'in_progress',
  'pushed',
  'pr_open',
  'needs_human',
  'merged',
  'declined',
  'cancelled',
]);

// What a follow-up session of a ticket is, and so what Resume starts: a resumption, a fix of the
// build, or a review of its pull request's comments.
export const followUpKindSchema = targetSourceSchema.exclude(['plan']);

// The statuses a resolver or the human writes: a ticket is cancelled only by the Builder, with its
// sessions and its plan (BuilderService.cancel).
export const writtenTicketStatusSchema = ticketStatusSchema.exclude(['cancelled']);

// A ticket's branch read back: one written before a schema held its writes, and not named as git
// names a branch, is read as none, so that no agent runs git with it nor reads it in its instructions.
export const storedBranchSchema = ticketBranchSchema.nullable().catch(null);

// A pull request of the code host, by its number.
export const pullRequestIdSchema = z.number().int().positive();

// The cursor of the newest pull request comment a resolver evaluated, as list_pull_request_comments
// gave it: its code host's, opaque, as long as a creation time and an id.
export const lastCommentSeenSchema = z.string().trim().max(200);

// What a resolver notes of the ticket it holds, for its next session.
export const ticketNotesSchema = z.string().trim().max(1000);

// What a resolver changes of the ticket it holds (update_ticket, built from these fields), and the
// human too. Never its branch, which the API alone writes at the claim, nor its pull request, which
// the pull request sync alone finds (D136).
export const ticketPatchSchema = z.object({
  status: writtenTicketStatusSchema.optional(),
  lastCommentSeen: lastCommentSeenSchema.nullable().optional(),
  notes: ticketNotesSchema.nullable().optional(),
});

// What the human corrects of a ticket of theirs: the same fields, never the resolver that holds it. An
// open ticket stays on its resolver (D58); only a Reassign of its plan moves it (D59).
export const userTicketPatchBodySchema = ticketPatchSchema;

export const ticketsQuerySchema = z
  .object({
    projectId: z.string().optional(),
    status: ticketStatusSchema.optional(),
    slot: slotQuerySchema.optional(),
    open: booleanFlagSchema.optional(),
  })
  .extend(pageQuerySchema.shape);

export const ticketViewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  codeHostRepo: z.string().nullable(),
  key: z.string(),
  // Its summary on the tracker, as stored when it was claimed; null for a ticket claimed before.
  summary: z.string().nullable(),
  // The plan of a planned ticket (a Builder ticket's included): the plan whose ticket the session
  // that claimed it was started for; null otherwise.
  planId: z.string().nullable(),
  slot: z.number(),
  branch: z.string().nullable(),
  pullRequestId: z.number().nullable(),
  // Its page on the code host; null without a pull request, or a repository the code host knows.
  pullRequestUrl: z.string().nullable(),
  status: ticketStatusSchema,
  lastCommentSeen: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  runs: z.number(),
  costUsd: z.number(),
  durationMs: z.number(),
  // The human actions of this ticket not done yet: the resolver needs the human.
  openHumanActions: z.number(),
  // The follow-up session of the ticket while it is queued or running, and what it is: a resumption
  // after a human answered, a fix of its red build, or a review of its pull request's comments — as
  // the run planner prepares it from the ticket now (TicketSessionsUtils.followUpKindOf).
  followUpRun: z
    .object({
      id: z.string(),
      status: runStatusSchema,
      kind: followUpKindSchema,
    })
    .nullable(),
  // What Resume starts on it now, with no session on it: a resumption (waiting for a human, or left
  // in progress by a session that ended), a fix of its red build, or a review of its open pull
  // request's comments; null when it cannot be resumed.
  resumeAs: followUpKindSchema.nullable(),
});

export const resumeResultSchema = z.object({
  runId: z.string(),
});

import { z } from 'zod';
import { actorTypeSchema } from '../../actors/actors.validators';
import { booleanFlagSchema, pageQuerySchema, pageSchemaOf } from '../../common/common.validators';
import { LOG_PAGE_LINES, MAX_LOG_LINES } from './views.constants';
import { runStatusSchema, logKindSchema } from '@tillerly/runner/protocol/runs/runs.validators';
import { slotQuerySchema } from '@tillerly/runner/protocol/actors/actors.validators';
import { ticketKeySchema } from '@tillerly/runner/protocol/connectors/connectors.validators';
import { sessionStopViewSchema } from '../../work/stops/stops.validators';
import { ownerViewSchema } from '../../tenancy/tenancy.validators';
import { runTriggerSchema } from '../runs.validators';
import {
  sandboxModeSchema,
  destinationSchema,
  refusedFolderSchema,
} from '@tillerly/runner/protocol/sandbox/sandbox.validators';

export const listRunsQuerySchema = z
  .object({
    actorType: actorTypeSchema.optional(),
    slot: slotQuerySchema.optional(),
    projectId: z.string().optional(),
    planId: z.string().optional(),
    // The sessions of a ticket: on it as a planned ticket, following it up, or having claimed it.
    ticketKey: ticketKeySchema.optional(),
    status: runStatusSchema.optional(),
    // The viewer's own sessions only: the Agents of Work, the slots of their Runner.
    mine: booleanFlagSchema.transform((flag) => flag === 'true').optional(),
  })
  .extend(pageQuerySchema.shape);

// The Triage page's list: newest first, by pages.
export const listTriagesQuerySchema = pageQuerySchema;

export const logsQuerySchema = z.object({
  afterSeq: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(MAX_LOG_LINES).default(LOG_PAGE_LINES),
});

// A row of the sessions' spend as PostgreSQL groups it for Outcomes (D149): the bucket null on a
// period's total.
export const spendRowSchema = z.object({
  group: z.string(),
  period: z.enum(['current', 'previous']),
  bucket: z.string().nullable(),
  agent: actorTypeSchema,
  cost_usd: z.number(),
  sessions: z.number().int(),
  interrupted: z.number().int(),
});

export const spendRowsSchema = z.array(spendRowSchema);

// A run that ran its actor's Default prompt, with the revisions (prompt_revisions.hash) of its Core
// instructions and its Default instructions; null for a run that recorded none.
export const runDefaultPromptViewSchema = z.object({
  kind: z.literal('default'),
  coreRevision: z.string().nullable(),
  instructionsRevision: z.string().nullable(),
});

// A run that ran a version of its owner's Custom prompt: the prompt, its name, the version's number,
// and the revision of the Core instructions it ran with.
export const runVersionPromptViewSchema = z.object({
  kind: z.literal('version'),
  promptId: z.string(),
  name: z.string(),
  number: z.number(),
  coreRevision: z.string().nullable(),
});

// A run of a first-version Custom prompt (custom_prompt): before versions, its text was not kept.
export const runFirstVersionPromptViewSchema = z.object({
  kind: z.literal('firstVersion'),
});

// The prompt a run ran, as its page reads it: the Default prompt, a version of its owner's Custom
// prompt, or a first-version Custom prompt.
export const runPromptViewSchema = z.discriminatedUnion('kind', [
  runDefaultPromptViewSchema,
  runVersionPromptViewSchema,
  runFirstVersionPromptViewSchema,
]);

// A session's sandbox as its page shows it: its mode, the destinations of its commands — the refused
// first, then by connections — and how many more were counted past those kept.
export const runSandboxViewSchema = z.object({
  mode: sandboxModeSchema,
  destinations: z.array(destinationSchema),
  otherDestinations: z.number(),
});

// A run as the lists read it: the run page's neighbours, the Triage page and Settings › Harness.
export const runViewSchema = z.object({
  id: z.string(),
  // Whose session it is: only they stop or cancel it.
  owner: ownerViewSchema,
  actorType: actorTypeSchema,
  slot: z.number(),
  slotName: z.string(),
  projectId: z.string().nullable(),
  projectName: z.string().nullable(),
  planId: z.string().nullable(),
  planTitle: z.string().nullable(),
  // The planned ticket a resolver session implements.
  targetTicketKey: z.string().nullable(),
  // The ticket a follow-up session goes back to: its review, or its resumption.
  followUpTicketKey: z.string().nullable(),
  trigger: runTriggerSchema,
  status: runStatusSchema,
  blockedReason: z.string().nullable(),
  model: z.string().nullable(),
  queuedAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
  numTurns: z.number().nullable(),
  costUsd: z.number().nullable(),
  error: z.string().nullable(),
  ticketKeys: z.array(z.string()),
});

export const runDetailViewSchema = runViewSchema.extend({
  // When it was deleted from the Triage page: its log is gone, its cost stays.
  removedAt: z.string().nullable(),
  // When its log was deleted (D119): by its organization's log retention, or with its removal from the
  // Triage page. Its status, cost and final report stay; its log has no lines.
  logRemovedAt: z.string().nullable(),
  harnessKey: z.string().nullable(),
  // The version of its harness its Runner last reported when it started (D133).
  harnessVersion: z.string().nullable(),
  // The prompt it ran: its owner's Custom prompt version, a first-version Custom prompt, or the
  // Default prompt — that too for a run not started yet, and for one started before the runs
  // recorded it.
  prompt: runPromptViewSchema,
  summary: z.string().nullable(),
  permissionDenials: z.array(z.string()),
  // The sandbox its commands ran in and where they went (D133); null when its Runner reported none —
  // it has not ended, it ended before its harness ran, or its Runner is older than the sandbox's
  // report.
  sandbox: runSandboxViewSchema.nullable(),
  // Whether its actor runs in a sandbox at all: the triage and the publisher run no command, and have
  // none (ACTOR_SANDBOXED).
  sandboxed: z.boolean(),
  // The folders it was refused that its owner may allow on their machine (D206): a link by its own path,
  // a tool's folder of code by its own; none for a session refused nothing, or of an older Runner.
  refusedFolders: z.array(refusedFolderSchema),
  // The planned ticket it was started for, of its plan (planId): what starts it again when no resolver
  // held the ticket yet.
  planTicketId: z.string().nullable(),
  // Why a resolver's session stopped or failed, from the human action it left (D159): its
  // page's last section, Why it stopped; null for any other session.
  stop: sessionStopViewSchema.nullable(),
});

export const runLogViewSchema = z.object({
  seq: z.number(),
  at: z.string(),
  kind: logKindSchema,
  nested: z.boolean(),
  message: z.string(),
  detail: z.string().nullable(),
});

// What the agents cost in dollars, by agent: every actor type, 0 for one that ran nothing.
export const costByActorSchema = z.record(actorTypeSchema, z.number());

export const costTotalsSchema = z.object({
  todayUsd: z.number(),
  last7DaysUsd: z.number(),
  last30DaysUsd: z.number(),
  totalUsd: z.number(),
  runsToday: z.number(),
  // The last 7 days by agent: Settings › Harness draws a bar of each.
  byActor: costByActorSchema,
});

// A triage as the Triage page lists it: its project, how it went, what it cost, and the bugs it filed
// (the tickets of its human actions, in the order it filed them).
export const triageRunViewSchema = z.object({
  id: z.string(),
  // Whose triage it was: only they remove it.
  owner: ownerViewSchema,
  projectId: z.string().nullable(),
  projectName: z.string().nullable(),
  trigger: runTriggerSchema,
  status: runStatusSchema,
  blockedReason: z.string().nullable(),
  queuedAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
  costUsd: z.number().nullable(),
  bugs: z.array(z.string()),
});

// The page GET /api/runs answers, newest first, a page at a time.
export const runViewPageSchema = pageSchemaOf(runViewSchema);

// The list GET /api/runs/:id/logs answers.
export const runLogViewsSchema = z.array(runLogViewSchema);

// The page GET /api/triages answers, newest first, a page at a time.
export const triageRunViewPageSchema = pageSchemaOf(triageRunViewSchema);

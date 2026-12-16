import { z } from 'zod';
import { runStatusSchema } from '@tillerly/runner/protocol/runs/runs.validators';

export const runTriggerSchema = z.enum(['manual', 'schedule']);

// Where a resolver session's ticket comes from (TargetTicket's source): a plan, a review, a fix of the
// build, a resumption. test/runs/target-source.spec.ts holds it equal to TargetTicket's sources.
export const targetSourceSchema = z.enum(['plan', 'review', 'fix_build', 'resume']);

// Why a queued run waits, as the outbox's RunBlocked says it and the run keeps it (D150):
// its owner paused their sessions (D204); their Runner offline, connecting — paired, never seen, within RUNNER_CONNECTING_MS — or not
// paired, or anything else. A closed list a reading of the waits counts by; the reason itself, which
// names the member, stays on the run. A code is added when a reading needs it; Outcomes counts
// runner_offline alone.
export const runBlockedCodeSchema = z.enum([
  'paused',
  'runner_offline',
  'runner_connecting',
  'runner_not_paired',
  'other',
]);

// A run just queued, as the dashboard receives it when it asks for one.
export const queuedRunViewSchema = z.object({
  id: z.string(),
  actorId: z.string(),
  slot: z.number(),
  projectId: z.string().nullable(),
  planId: z.string().nullable(),
  planTicketId: z.string().nullable(),
  followUpTicketId: z.string().nullable(),
  sessionId: z.string().nullable(),
  trigger: runTriggerSchema,
  status: runStatusSchema,
  blockedReason: z.string().nullable(),
  harnessKey: z.string().nullable(),
  model: z.string().nullable(),
  queuedAt: z.string(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  durationMs: z.number().nullable(),
  numTurns: z.number().nullable(),
  costUsd: z.number().nullable(),
  summary: z.string().nullable(),
  error: z.string().nullable(),
  removedAt: z.string().nullable(),
});

// The run of a plan that is answering or publishing right now.
export const planActiveRunSchema = z.object({
  id: z.string(),
  actorType: z.enum(['planner', 'publisher']),
  status: runStatusSchema,
  blockedReason: z.string().nullable(),
  startedAt: z.string().nullable(),
});

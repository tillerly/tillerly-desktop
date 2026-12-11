import { z } from 'zod';
import { actorTypeSchema } from '../actors/actors.validators';
import { runStatusSchema } from '@tillerly/runner/protocol/runs/runs.validators';
import { foldedBuildStateSchema } from '../work/builds/builds.validators';
import { ticketStatusSchema } from '../work/work.validators';
import { runBlockedCodeSchema } from '../runs/runs.validators';

// The run a Run event is about, and where it works: a project, a plan, a planned or followed-up
// ticket. An event stored before the picked tickets went still carries a pickedTicketId, which is
// stripped.
const runEventPayloadSchema = z.object({
  runId: z.string(),
  actorType: actorTypeSchema,
  status: runStatusSchema,
  projectId: z.string().nullable(),
  planId: z.string().nullable(),
  planTicketId: z.string().nullable(),
  followUpTicketId: z.string().nullable(),
  error: z.string().nullable(),
});

// A queued run's reason to wait changed (D150): the run, and why by its code, never the sentence.
const runBlockedPayloadSchema = runEventPayloadSchema.extend({ code: runBlockedCodeSchema });

const planEventPayloadSchema = z.object({ planId: z.string() });

// A member, as an event names them: their name as it was when it happened.
const eventMemberSchema = z.object({ id: z.string(), name: z.string() });

// The name of every domain event (domainEventSchema), in its order: what the Builder's timeline
// names an entry by. test/domain-events/domain-events.spec.ts holds the two the same.
export const domainEventNameSchema = z.enum([
  'RunQueued',
  'RunStarted',
  'RunFinished',
  'RunBlocked',
  'ImplementationRequested',
  'PlanPublished',
  'PlanPublishFailed',
  'OwnerChanged',
  'TicketStatusChanged',
  'HeadCommitChanged',
  'HumanActionOpened',
  'PermissionRequestAsked',
  'BuildChanged',
]);

// Every domain event, named by what happened. A name never names a provider: a build is a build,
// whichever CI ran it. The whole event is what the outbox stores.
export const domainEventSchema = z.discriminatedUnion('name', [
  z.object({ name: z.literal('RunQueued'), payload: runEventPayloadSchema }),
  z.object({ name: z.literal('RunStarted'), payload: runEventPayloadSchema }),
  z.object({ name: z.literal('RunFinished'), payload: runEventPayloadSchema }),
  z.object({ name: z.literal('RunBlocked'), payload: runBlockedPayloadSchema }),
  z.object({ name: z.literal('ImplementationRequested'), payload: planEventPayloadSchema }),
  z.object({ name: z.literal('PlanPublished'), payload: planEventPayloadSchema }),
  z.object({ name: z.literal('PlanPublishFailed'), payload: planEventPayloadSchema }),
  // A ticket moved to another member with its plan (Reassign, D59).
  z.object({
    name: z.literal('OwnerChanged'),
    payload: z.object({ planId: z.string(), from: eventMemberSchema, to: eventMemberSchema }),
  }),
  z.object({
    name: z.literal('TicketStatusChanged'),
    payload: z.object({ ticketId: z.string(), projectId: z.string(), status: ticketStatusSchema }),
  }),
  z.object({
    name: z.literal('HeadCommitChanged'),
    payload: z.object({ ticketId: z.string(), projectId: z.string(), commit: z.string() }),
  }),
  // A human action opened for its member (D158): what their Runner app tells them. Its
  // subject key is its ticket's, when it has one.
  z.object({
    name: z.literal('HumanActionOpened'),
    payload: z.object({ humanActionId: z.string(), memberId: z.string() }),
  }),
  // A running session asked its member for a permission (D154): what their Runner app tells them,
  // never muted (D161). Its subject key is its run's first ticket's, when it has one.
  z.object({
    name: z.literal('PermissionRequestAsked'),
    payload: z.object({ permissionRequestId: z.string(), memberId: z.string() }),
  }),
  z.object({
    name: z.literal('BuildChanged'),
    payload: z.object({
      ticketId: z.string(),
      projectId: z.string(),
      commit: z.string(),
      state: foldedBuildStateSchema,
    }),
  }),
]);

// A ticket's merge as PostgreSQL reads it from TicketStatusChanged for Outcomes (D149).
export const ticketMergeRowsSchema = z.array(
  z.object({
    ticket_id: z.string(),
    at: z.date(),
    period: z.enum(['current', 'previous']),
    bucket: z.string(),
  }),
);

// A run's wait as PostgreSQL reads it from RunBlocked, RunStarted and RunFinished for Outcomes (D150).
export const runWaitRowsSchema = z.array(
  z.object({
    run_id: z.string(),
    at: z.date(),
    other_at: z.date().nullable(),
    period: z.enum(['current', 'previous']),
    bucket: z.string(),
  }),
);

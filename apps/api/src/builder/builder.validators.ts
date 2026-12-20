import { z } from 'zod';
import { domainEventNameSchema } from '../domain-events/domain-events.validators';
import { ticketKeySchema } from '@tillerly/runner/protocol/connectors/connectors.validators';
import { ticketBranchSchema } from '@tillerly/runner/protocol/work/work.validators';
import { ownerViewSchema } from '../tenancy/tenancy.validators';
import { followUpKindSchema } from '../work/work.validators';

// The boxes of the flow, in their order (BUILDER_FLOW).
export const builderStepSchema = z.enum([
  'plan',
  'publish',
  'resolve',
  'pull_request',
  'ci',
  'qa',
  'merge',
]);

// A Step's state as its view says it. pending: not reached. queued: its session waits to start,
// derived from the session and never stored (D219). waiting: on something outside (a reviewer, a
// build that has not started). needs_you: on the member. closed: the pull request was declined.
export const builderStepViewStateSchema = z.enum([
  'pending',
  'queued',
  'running',
  'waiting',
  'needs_you',
  'done',
  'skipped',
  'failed',
  'closed',
]);

// A Step's state as the flow stores and moves it: every state of the view but queued.
export const builderStepStateSchema = builderStepViewStateSchema.exclude(['queued']);

export const builderTicketStatusSchema = z.enum(['active', 'done', 'declined']);

// How a ticket came in the Builder: started, from the list of the projects' tickets, with a plan of
// its own; planned, a ticket of a plan of Plans, put in by its implementation (D80).
export const builderTicketOriginSchema = z.enum(['started', 'planned']);

// Start: a ticket of the member's projects, and the repository it goes to. withPlan, true when
// absent: the planner reviews the ticket first; false: Start without a plan, a resolver starts at once.
// branch: an existing branch of the repository its resolver continues (D136); absent, a new one.
export const startBuilderTicketBodySchema = z.object({
  key: ticketKeySchema,
  projectId: z.string().min(1),
  withPlan: z.boolean().optional(),
  branch: ticketBranchSchema.optional(),
});

export const builderTicketsQuerySchema = z.object({
  status: builderTicketStatusSchema.optional(),
});

// JSON: what a box shows of its Step. Every field is optional: each Step fills what it has.
export const builderStepDetailSchema = z.object({
  // The session of the Step: the planner's turn, the publisher, the resolver.
  runId: z.string().optional(),
  error: z.string().optional(),
  pullRequestId: z.number().optional(),
  // The head commit the CI and QA Steps are about.
  commit: z.string().optional(),
});

// A Builder ticket merged in a window, as PostgreSQL answers it for Outcomes (D149).
export const mergedTicketRowSchema = z.object({
  key: z.string(),
  owner_id: z.string(),
  plan_id: z.string().nullable(),
  plan_ticket_id: z.string().nullable(),
  started_at: z.date(),
  merged_at: z.date(),
  period: z.enum(['current', 'previous']),
  bucket: z.string(),
});

export const mergedTicketRowsSchema = z.array(mergedTicketRowSchema);

// Every event but a run's reason to wait (D150), a human action opened and a Permission request asked,
// which only the Runner app is told (D158, D154): the item is Work's, the request its session's, and
// the ticket's timeline tells what its sessions did.
export const timelineEventNameSchema = domainEventNameSchema.exclude([
  'RunBlocked',
  'HumanActionOpened',
  'PermissionRequestAsked',
]);

export const builderStepViewSchema = z.object({
  step: builderStepSchema,
  state: builderStepViewStateSchema,
  // Queued: why its session cannot start yet (its blocked reason), null when it only waits for its
  // turn. Null in every other state.
  blockedReason: z.string().nullable(),
  // How many times the Step started.
  attempt: z.number(),
  detail: builderStepDetailSchema,
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

// A Builder ticket, as the list and the canvas show it.
export const builderTicketViewSchema = z.object({
  id: z.string(),
  // Who started it: only they act on its Steps or cancel it.
  owner: ownerViewSchema,
  // Whoever reads it may reassign it with its plan.
  reassignable: z.boolean(),
  key: z.string(),
  summary: z.string(),
  projectId: z.string(),
  projectName: z.string(),
  // How it came in the Builder: started from the list, or planned, a ticket of a plan of Plans (D80).
  origin: builderTicketOriginSchema,
  // The plan it is worked from: its own, or the plan of Plans it is a ticket of.
  planId: z.string().nullable(),
  // Planned: its plan, its T<N> and the title of its plan.
  planTicket: z
    .object({
      planId: z.string(),
      position: z.number(),
      planTitle: z.string(),
    })
    .nullable(),
  status: builderTicketStatusSchema,
  // The first Step neither done nor skipped; none once the ticket is done or declined.
  currentStep: builderStepSchema.nullable(),
  steps: z.array(builderStepViewSchema),
  qaDoneCommit: z.string().nullable(),
  // The resolvers' ticket of its key, in its repository, once a resolver claimed it: what Resume
  // (Fix the build, Read the comments) acts on.
  deliveryTicket: z
    .object({
      id: z.string(),
      resumeAs: followUpKindSchema.nullable(),
    })
    .nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// One fact of the ticket's journey, from the outbox: what happened, when, and the state it named.
export const builderTimelineEntrySchema = z.object({
  name: timelineEventNameSchema,
  at: z.string(),
  state: z.string().nullable(),
});

export const builderTicketDetailViewSchema = builderTicketViewSchema.extend({
  timeline: z.array(builderTimelineEntrySchema),
});

// The list GET /api/builder-tickets answers.
export const builderTicketViewsSchema = z.array(builderTicketViewSchema);

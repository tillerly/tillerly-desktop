import type { z } from 'zod';
import type { DomainEventOf } from '../domain-events/domain-events.types';
import type { StoredDomainEvent } from '../domain-events/domain-events.interface';
import type {
  builderStepDetailSchema,
  builderStepSchema,
  builderStepStateSchema,
  builderStepViewStateSchema,
  builderTicketsQuerySchema,
  builderTicketOriginSchema,
  builderTicketStatusSchema,
  mergedTicketRowSchema,
  startBuilderTicketBodySchema,
  timelineEventNameSchema,
  builderTicketViewSchema,
  builderTicketDetailViewSchema,
  builderStepViewSchema,
  builderTimelineEntrySchema,
} from './builder.validators';

export type BuilderStep = z.infer<typeof builderStepSchema>;

export type BuilderStepState = z.infer<typeof builderStepStateSchema>;

// A Step's state as its view says it: the stored states, and queued while its session waits to start
// (D219).
export type BuilderStepViewState = z.infer<typeof builderStepViewStateSchema>;

export type BuilderTicketStatus = z.infer<typeof builderTicketStatusSchema>;

export type BuilderTicketOrigin = z.infer<typeof builderTicketOriginSchema>;

// Whether a Builder ticket is of a plan ticket, as a key of BUILDER_ORIGIN.
export type HasPlanTicketKey = `${boolean}`;

export type StartBuilderTicketBody = z.infer<typeof startBuilderTicketBodySchema>;

// How a Start goes: with a plan (the planner reviews T1 first), or without (a resolver starts at once).
export type StartMode = 'withPlan' | 'withoutPlan';

// The body's withPlan as a key of START_MODE: absent is "undefined".
export type WithPlanKey = `${boolean | undefined}`;

export type BuilderTicketsQuery = z.infer<typeof builderTicketsQuerySchema>;

export type BuilderStepDetail = z.infer<typeof builderStepDetailSchema>;

// What a RunFinished event tells the Builder's flow.
export type RunFinishedPayload = DomainEventOf<'RunFinished'>['payload'];

// A fact of a run the Builder moves its Steps on (BuilderEventsListener), as the outbox delivers it.
export type RunEvent = StoredDomainEvent<DomainEventOf<'RunQueued' | 'RunStarted' | 'RunFinished'>>;

// The events a Builder ticket's timeline shows (timelineEventNameSchema): every event about its key but
// a queued run's reason to wait (D150), which the run's Waiting notice shows while it lasts and which
// would crowd the timeline.
export type TimelineEventName = z.infer<typeof timelineEventNameSchema>;

export type TimelineEvent = DomainEventOf<TimelineEventName>;

// A Builder ticket merged in a window, as PostgreSQL answers it (Outcomes).
export type MergedTicketRecord = z.infer<typeof mergedTicketRowSchema>;

export type BuilderTicketView = z.infer<typeof builderTicketViewSchema>;

export type BuilderTicketDetailView = z.infer<typeof builderTicketDetailViewSchema>;

export type BuilderStepView = z.infer<typeof builderStepViewSchema>;

export type BuilderTimelineEntry = z.infer<typeof builderTimelineEntrySchema>;

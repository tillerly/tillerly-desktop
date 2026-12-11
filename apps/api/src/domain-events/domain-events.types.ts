import type { z } from 'zod';
import type { StoredDomainEvent } from './domain-events.interface';
import type {
  domainEventSchema,
  runWaitRowsSchema,
  ticketMergeRowsSchema,
} from './domain-events.validators';

export type DomainEvent = z.infer<typeof domainEventSchema>;

export type DomainEventName = DomainEvent['name'];

export type DomainEventOf<N extends DomainEventName> = Extract<DomainEvent, { name: N }>;

// Reacts to one kind of event. It must be idempotent: an event reaches it again after a failure or
// a restart, until it succeeds.
export type DomainEventListener<N extends DomainEventName> = (
  stored: StoredDomainEvent<DomainEventOf<N>>,
) => Promise<void>;

// A ticket's merge and a run's wait as PostgreSQL answers them (Outcomes).
export type TicketMergeRecord = z.infer<typeof ticketMergeRowsSchema>[number];

export type RunWaitRecord = z.infer<typeof runWaitRowsSchema>[number];

import type { DomainEvent } from './domain-events.types';
import type { PeriodPlace } from '../common/common.interface';

// An event a producer appends in the transaction of its fact.
export interface NewDomainEvent {
  event: DomainEvent;
  // The Jira key the event is about, when it has one.
  subjectKey: string | null;
  // The organization of the row the event is about (D25).
  tenantId: string;
}

// What a producer's write returns inside its transaction: its own result, and the events it
// announces (none when it changed nothing worth announcing).
export interface AnnouncedWrite<T> {
  value: T;
  events: NewDomainEvent[];
}

// An event of the outbox, as its listeners receive it.
export interface StoredDomainEvent<E extends DomainEvent = DomainEvent> {
  id: number;
  // The organization of the row the event is about.
  tenantId: string;
  subjectKey: string | null;
  createdAt: Date;
  event: E;
}

// A row of the outbox not handled yet. Its event is null when the stored JSON no longer parses:
// written by a version of the service whose events had another shape.
export interface PendingDomainEvent {
  id: number;
  tenantId: string;
  subjectKey: string | null;
  createdAt: Date;
  event: DomainEvent | null;
}

// The rows of one pass of the dispatcher, split by whether they can be delivered.
export interface PendingDomainEvents {
  readable: StoredDomainEvent[];
  unreadableIds: number[];
}

// A ticket of Delivery whose pull request was merged in a window, when TicketStatusChanged said so
// (Outcomes' pull requests merged), with the period and bucket of that moment.
export interface TicketMergeAt extends PeriodPlace {
  ticketId: string;
  at: Date;
}

// A queued run's wait of one RunBlocked code that began in a window (Outcomes' wait for an offline
// Runner, D150): when it began, the run's next RunBlocked of another code if one came, and the period
// and bucket of its start. Where no other code came, the run's start or end closes it (RunSpan).
export interface RunWaitAt extends PeriodPlace {
  runId: string;
  at: Date;
  otherAt: Date | null;
}

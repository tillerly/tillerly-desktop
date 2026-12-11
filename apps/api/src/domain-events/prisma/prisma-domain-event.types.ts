import type { Prisma } from '../../generated/prisma/client';
import type { domainEventSelect } from '../domain-event.mapper';
import type { DomainEvent } from '../domain-events.types';

export type DomainEventRow = Prisma.DomainEventGetPayload<{ select: typeof domainEventSelect }>;

// A row of the outbox to write: its payload the whole event, which jsonb keeps as it is.
export type DomainEventData = Omit<Prisma.DomainEventCreateManyInput, 'payload'> & {
  payload: DomainEvent;
};

// A transaction of a producer's repository, which the outbox writes into.
export type DomainEventTransaction = Prisma.TransactionClient;

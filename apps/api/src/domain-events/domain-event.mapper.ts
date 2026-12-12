import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { JsonUtils } from '../common/utils/json.utils';
import type {
  NewDomainEvent,
  PendingDomainEvent,
  RunWaitAt,
  TicketMergeAt,
} from './domain-events.interface';
import type { RunWaitRecord, TicketMergeRecord } from './domain-events.types';
import { domainEventSchema } from './domain-events.validators';
import type { DomainEventData, DomainEventRow } from './prisma/prisma-domain-event.types';

// The outbox's rows mapped: the select of `domain_events`, a row to a pending event — its payload,
// the event whole, read back by the catalog's schema, `null` once it no longer reads —, an event to
// its row (`toData`), and the rows of the outcomes' reads (`toTicketMerge`, `toRunWait`).
export const domainEventSelect = {
  id: true,
  tenantId: true,
  subjectKey: true,
  payload: true,
  createdAt: true,
} satisfies Prisma.DomainEventSelect;

@Injectable()
export class DomainEventMapper {
  constructor(private readonly json: JsonUtils) {}

  // The payload column holds the whole event, its name included, so one schema reads it back.
  toPending(row: DomainEventRow): PendingDomainEvent {
    return {
      id: row.id,
      tenantId: row.tenantId,
      subjectKey: row.subjectKey,
      createdAt: row.createdAt,
      event: this.json.parseValue({
        value: row.payload,
        schema: domainEventSchema,
        fallback: null,
      }),
    };
  }

  toTicketMerge(row: TicketMergeRecord): TicketMergeAt {
    return { ticketId: row.ticket_id, at: row.at, period: row.period, bucket: row.bucket };
  }

  toRunWait(row: RunWaitRecord): RunWaitAt {
    return {
      runId: row.run_id,
      at: row.at,
      otherAt: row.other_at,
      period: row.period,
      bucket: row.bucket,
    };
  }

  toData({ event, subjectKey, tenantId }: NewDomainEvent): DomainEventData {
    return { name: event.name, subjectKey, tenantId, payload: event };
  }
}

import { Injectable } from '@nestjs/common';
import type { PendingDomainEvent, PendingDomainEvents } from '../domain-events.interface';

// What a drain of the outbox decides of the events it read: which it can deliver and which no
// longer parse (`split`), and where its next read starts (`cursorAfter`).
@Injectable()
export class DomainEventsUtils {
  // The events that can be delivered, and the ids of those whose JSON no longer parses.
  split(pending: PendingDomainEvent[]): PendingDomainEvents {
    return {
      readable: pending.flatMap(({ event, ...stored }) => (event ? [{ ...stored, event }] : [])),
      unreadableIds: pending.filter(({ event }) => event === null).map(({ id }) => id),
    };
  }

  // Where the next read of a pass starts: after the last event of a full batch, or nowhere when the
  // batch was the last one.
  cursorAfter(pending: PendingDomainEvent[], batch: number): number | null {
    return pending.length < batch ? null : (pending.at(-1)?.id ?? null);
  }
}

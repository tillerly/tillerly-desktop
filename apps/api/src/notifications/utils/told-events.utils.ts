import { Injectable } from '@nestjs/common';
import type { StoredDomainEvent } from '../../domain-events/domain-events.interface';
import { NOTIFICATION_FRESH_MS, NOTIFIED_EVENTS_KEPT } from '../notifications.constants';

// Which events of the outbox are told (live only): one written in the last minutes, and never
// told before by this process — the outbox delivers an event again while another listener of it
// fails, and at the start of the API. It remembers the last NOTIFIED_EVENTS_KEPT it told; a restart
// forgets them, and the freshness bounds what it may tell again.
@Injectable()
export class ToldEventsUtils {
  private readonly told = new Set<number>();

  // Whether to tell it now, and if so, remembers it as told.
  tellOnce({ id, createdAt }: StoredDomainEvent, now: Date): boolean {
    const fresh = now.getTime() - createdAt.getTime() <= NOTIFICATION_FRESH_MS;
    const tell = fresh && !this.told.has(id);
    return tell && this.remember(id);
  }

  private remember(id: number): true {
    this.told.add(id);
    Array.from(this.told)
      .slice(0, Math.max(0, this.told.size - NOTIFIED_EVENTS_KEPT))
      .forEach((old) => this.told.delete(old));
    return true;
  }
}

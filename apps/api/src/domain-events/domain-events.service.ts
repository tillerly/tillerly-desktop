import type { PeriodWindow } from '../common/common.interface';
import type { RunBlockedCode } from '../runs/runs.types';
import type { RunWaitAt, TicketMergeAt } from './domain-events.interface';
import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Interval } from '@nestjs/schedule';
import { ErrorUtils } from '../common/utils/error.utils';
import { DomainEventRepository } from './domain-event.repository';
import { DOMAIN_EVENTS_BATCH, DOMAIN_EVENTS_REPLAY_MS } from './domain-events.constants';
import type { StoredDomainEvent } from './domain-events.interface';
import type { DomainEventListener, DomainEventName } from './domain-events.types';
import { DomainEventsUtils } from './utils/domain-events.utils';
import type { TenantRef } from '../tenancy/tenancy.interface';

// Delivers the outbox to the listeners of other contexts, so that a producer never knows who
// reacts. An event is handled once every listener of its name succeeded; until then it is
// delivered again — after the next commit, at start, and every minute.
@Injectable()
export class DomainEventsService implements OnApplicationBootstrap {
  private readonly logger = new Logger('DomainEventsService');
  private dispatching = false;
  private dispatchAgain = false;

  constructor(
    private readonly outbox: DomainEventRepository,
    private readonly emitter: EventEmitter2,
    private readonly events: DomainEventsUtils,
    private readonly errors: ErrorUtils,
  ) {}

  // Registered by a listener's module when it starts, before the first dispatch.
  on<N extends DomainEventName>(name: N, listener: DomainEventListener<N>): void {
    this.emitter.on(name, listener);
  }

  // The readable events of those names about one Jira key, newest first: what happened to that
  // ticket, as its timeline tells it.
  async timelineOf(
    tenant: TenantRef,
    subjectKey: string,
    names: readonly DomainEventName[],
    limit: number,
  ): Promise<StoredDomainEvent[]> {
    return this.events.split(await this.outbox.timeline(tenant, subjectKey, names, limit)).readable;
  }

  // The tickets merged in the window, and the runs' waits of a code that began in it, read from the
  // outbox (Outcomes, D149, D150); and when the organization's first event of a name was written.
  ticketMergesWithin(tenant: TenantRef, window: PeriodWindow): Promise<TicketMergeAt[]> {
    return this.outbox.ticketMergesWithin(tenant, window);
  }

  waitsWithin(tenant: TenantRef, window: PeriodWindow, code: RunBlockedCode): Promise<RunWaitAt[]> {
    return this.outbox.waitsWithin(tenant, window, code);
  }

  firstNamed(tenant: TenantRef, name: DomainEventName): Promise<Date | null> {
    return this.outbox.firstNamed(tenant, name);
  }

  // After a commit that appended events. It does not wait for the listeners.
  dispatch(): void {
    void this.drain();
  }

  // What was committed while the service was stopped, or failed before it stopped.
  onApplicationBootstrap(): void {
    this.dispatch();
  }

  @Interval('domain-events-replay', DOMAIN_EVENTS_REPLAY_MS)
  replay(): Promise<void> {
    return this.drain();
  }

  // One drain at a time, as the run queue's dispatcher: a call that arrives meanwhile makes the
  // running one read again once it ends. It never throws.
  async drain(): Promise<void> {
    if (this.dispatching) {
      this.dispatchAgain = true;
      return;
    }
    this.dispatching = true;
    try {
      do {
        this.dispatchAgain = false;
        await this.deliverPending();
      } while (this.dispatchAgain);
    } catch (error) {
      this.logger.error(`domain-events: ${this.errors.messageOf(error)}`);
    } finally {
      this.dispatching = false;
    }
  }

  // Every pending event, oldest first, batch after batch. A failed delivery stays pending and does
  // not hold back the events after it.
  private async deliverPending(): Promise<void> {
    let cursor: number | null = 0;
    while (cursor !== null) {
      const pending = await this.outbox.pending(cursor, DOMAIN_EVENTS_BATCH);
      const { readable, unreadableIds } = this.events.split(pending);
      await this.dropUnreadable(unreadableIds);
      for (const stored of readable) {
        await this.deliver(stored);
      }
      cursor = this.events.cursorAfter(pending, DOMAIN_EVENTS_BATCH);
    }
  }

  private async deliver(stored: StoredDomainEvent): Promise<void> {
    try {
      await this.emitter.emitAsync(stored.event.name, stored);
      await this.outbox.markHandled([stored.id], new Date());
    } catch (error) {
      this.logger.warn(
        `domain-events: ${stored.event.name} ${stored.id} was not handled: ${this.errors.messageOf(error)}`,
      );
    }
  }

  // An event no listener can read would be delivered forever: it is marked handled, and logged.
  private async dropUnreadable(ids: number[]): Promise<void> {
    ids.forEach((id) => this.logger.warn(`domain-events: event ${id} no longer parses, dropped`));
    await this.outbox.markHandled(ids, new Date());
  }
}

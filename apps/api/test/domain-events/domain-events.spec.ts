import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, expectTypeOf, test } from 'vitest';
import { DomainEventMapper } from '../../src/domain-events/domain-event.mapper';
import { DomainEventRepository } from '../../src/domain-events/domain-event.repository';
import { DOMAIN_EVENTS_BATCH } from '../../src/domain-events/domain-events.constants';
import type {
  NewDomainEvent,
  PendingDomainEvent,
  RunWaitAt,
  TicketMergeAt,
} from '../../src/domain-events/domain-events.interface';
import { DomainEventsService } from '../../src/domain-events/domain-events.service';
import type { DomainEvent, DomainEventName } from '../../src/domain-events/domain-events.types';
import { DomainEventsUtils } from '../../src/domain-events/utils/domain-events.utils';
import {
  domainEventNameSchema,
  domainEventSchema,
} from '../../src/domain-events/domain-events.validators';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import type { JsonValue } from '../../src/common/common.types';
import { OWNER } from '../tenancy/owner-fixtures';
import type { TenantRef } from '../../src/tenancy/tenancy.interface';

// The outbox's mechanism, the service built with `new`, a real `EventEmitter2` and an in-memory
// outbox: the names a timeline reads, each event once in order (D177); the mapper's round trip, and
// a payload of another shape read as none; `split` and `cursorAfter`; each listener receiving its
// own events in order, a failing one leaving its event pending and the next handled, a failed event
// delivered again, an unreadable one dropped, more than a batch delivered, two drains never at
// once; a ticket's timeline, its readable events newest first.
const mapper = new DomainEventMapper(new JsonUtils());
const utils = new DomainEventsUtils();

const statusChanged = (ticketId: string): DomainEvent => ({
  name: 'TicketStatusChanged',
  payload: { ticketId, projectId: 'p1', status: 'pr_open' },
});

const published = (planId: string): DomainEvent => ({ name: 'PlanPublished', payload: { planId } });

const ORGANIZATION = { tenantId: OWNER.tenantId };

// The outbox in memory: the rows a producer appended, read by id the way the table is.
class InMemoryDomainEventRepository extends DomainEventRepository {
  readonly rows: {
    id: number;
    name: string;
    tenantId: string;
    payload: JsonValue;
    subjectKey: string | null;
    handledAt: Date | null;
  }[] = [];

  append(...events: NewDomainEvent[]): void {
    events.forEach((event) => {
      const data = mapper.toData(event);
      this.rows.push({
        id: this.rows.length + 1,
        name: data.name,
        tenantId: event.tenantId,
        payload: data.payload,
        subjectKey: event.subjectKey,
        handledAt: null,
      });
    });
  }

  appendRaw(payload: JsonValue): void {
    this.rows.push({
      id: this.rows.length + 1,
      name: 'Unreadable',
      tenantId: OWNER.tenantId,
      payload,
      subjectKey: null,
      handledAt: null,
    });
  }

  async pending(after: number, limit: number): Promise<PendingDomainEvent[]> {
    return this.rows
      .filter((row) => row.handledAt === null && row.id > after)
      .slice(0, limit)
      .map((row) => mapper.toPending({ ...row, createdAt: new Date(0) }));
  }

  async bySubject(
    { tenantId }: TenantRef,
    subjectKey: string,
    limit: number,
  ): Promise<PendingDomainEvent[]> {
    return this.rows
      .filter((row) => row.tenantId === tenantId && row.subjectKey === subjectKey)
      .reverse()
      .slice(0, limit)
      .map((row) => mapper.toPending({ ...row, createdAt: new Date(0) }));
  }

  async timeline(
    tenant: TenantRef,
    subjectKey: string,
    names: readonly DomainEventName[],
    limit: number,
  ): Promise<PendingDomainEvent[]> {
    const named = (await this.bySubject(tenant, subjectKey, this.rows.length)).filter(
      (pending) => pending.event !== null && names.includes(pending.event.name),
    );
    return named.slice(0, limit);
  }

  // Outcomes' reads are PostgreSQL's (outcomes.spec, on a migrated database): none here.
  async ticketMergesWithin(): Promise<TicketMergeAt[]> {
    return [];
  }

  async waitsWithin(): Promise<RunWaitAt[]> {
    return [];
  }

  async firstNamed(): Promise<Date | null> {
    return null;
  }

  async markHandled(ids: number[], at: Date): Promise<void> {
    this.rows.filter((row) => ids.includes(row.id)).forEach((row) => (row.handledAt = at));
  }

  handled(): number[] {
    return this.rows.filter((row) => row.handledAt !== null).map((row) => row.id);
  }
}

const setup = () => {
  const outbox = new InMemoryDomainEventRepository();
  const emitter = new EventEmitter2();
  const service = new DomainEventsService(outbox, emitter, utils, new ErrorUtils());
  return { outbox, service };
};

describe('The names of the domain events (D177)', () => {
  test('Given the schema of the names the timeline reads, when it is compared with the events, then it names each event once, in their order', () => {
    expectTypeOf<DomainEventName>().toEqualTypeOf<(typeof domainEventNameSchema.options)[number]>();
    expect(domainEventSchema.options.map((event) => event.shape.name.value)).toStrictEqual(
      domainEventNameSchema.options,
    );
  });
});

describe('DomainEventMapper', () => {
  test('Given an event, when it is written and read back, then the same event and subject come out', () => {
    // given
    const event = statusChanged('t1');

    // when
    const data = mapper.toData({
      event,
      subjectKey: 'PAY-1',
      tenantId: OWNER.tenantId,
    });
    const pending = mapper.toPending({
      id: 7,
      tenantId: OWNER.tenantId,
      subjectKey: data.subjectKey ?? null,
      payload: data.payload,
      createdAt: new Date(0),
    });

    // then
    expect(data.name).toBe('TicketStatusChanged');
    expect(pending).toEqual({
      id: 7,
      tenantId: OWNER.tenantId,
      subjectKey: 'PAY-1',
      createdAt: new Date(0),
      event,
    });
  });

  test('Given a payload of another shape, when it is read, then its event is null', () => {
    const pending = mapper.toPending({
      id: 1,
      tenantId: OWNER.tenantId,
      subjectKey: null,
      payload: '{"name":"Gone","payload":{}}',
      createdAt: new Date(0),
    });

    expect(pending.event).toBeNull();
  });
});

describe('DomainEventsUtils', () => {
  test('Given readable and unreadable events, when they are split, then each goes to its side', () => {
    // given
    const pending: PendingDomainEvent[] = [
      { id: 1, ...ORGANIZATION, subjectKey: null, createdAt: new Date(0), event: published('a') },
      { id: 2, ...ORGANIZATION, subjectKey: null, createdAt: new Date(0), event: null },
    ];

    // when
    const { readable, unreadableIds } = utils.split(pending);

    // then
    expect(readable.map(({ id }) => id)).toEqual([1]);
    expect(unreadableIds).toEqual([2]);
  });

  test('Given a batch shorter than the limit, when the cursor is asked, then the pass ends', () => {
    const pending: PendingDomainEvent[] = [
      { id: 4, ...ORGANIZATION, subjectKey: null, createdAt: new Date(0), event: null },
    ];

    expect(utils.cursorAfter(pending, 2)).toBeNull();
    expect(utils.cursorAfter([...pending, { ...pending[0], id: 9 }], 2)).toBe(9);
  });
});

describe('DomainEventsService', () => {
  test('Given pending events, when the outbox is drained, then each listener gets its own, in order, and they are handled', async () => {
    // given
    const { outbox, service } = setup();
    const received: string[] = [];
    service.on('TicketStatusChanged', async ({ event, subjectKey }) => {
      received.push(`${event.payload.ticketId}:${subjectKey}`);
    });
    outbox.append(
      { event: statusChanged('t1'), subjectKey: 'PAY-1', tenantId: OWNER.tenantId },
      { event: published('plan'), subjectKey: null, tenantId: OWNER.tenantId },
      { event: statusChanged('t2'), subjectKey: 'PAY-2', tenantId: OWNER.tenantId },
    );

    // when
    await service.drain();

    // then
    expect(received).toEqual(['t1:PAY-1', 't2:PAY-2']);
    expect(outbox.handled()).toEqual([1, 2, 3]);
  });

  test('Given a listener that fails on one event, when the outbox is drained, then that event stays pending and the next ones are handled', async () => {
    // given
    const { outbox, service } = setup();
    service.on('TicketStatusChanged', async ({ event }) => {
      if (event.payload.ticketId === 'bad') throw new Error('boom');
    });
    outbox.append(
      { event: statusChanged('bad'), subjectKey: null, tenantId: OWNER.tenantId },
      { event: statusChanged('good'), subjectKey: null, tenantId: OWNER.tenantId },
    );

    // when
    await service.drain();

    // then
    expect(outbox.handled()).toEqual([2]);
  });

  test('Given an event that failed, when the outbox is drained again, then it is delivered again', async () => {
    // given
    const { outbox, service } = setup();
    let failures = 1;
    const deliveries: number[] = [];
    service.on('PlanPublished', async ({ id }) => {
      deliveries.push(id);
      if (failures-- > 0) throw new Error('not yet');
    });
    outbox.append({
      event: published('plan'),
      subjectKey: null,
      tenantId: OWNER.tenantId,
    });

    // when
    await service.drain();
    await service.drain();

    // then
    expect(deliveries).toEqual([1, 1]);
    expect(outbox.handled()).toEqual([1]);
  });

  test('Given an event that no longer parses, when the outbox is drained, then it is dropped instead of blocking', async () => {
    // given
    const { outbox, service } = setup();
    outbox.appendRaw({ name: 'NoSuchEvent' });

    // when
    await service.drain();

    // then
    expect(outbox.handled()).toEqual([1]);
  });

  test('Given more events than a batch, when the outbox is drained, then every batch is delivered', async () => {
    // given
    const { outbox, service } = setup();
    let received = 0;
    service.on('PlanPublished', async () => {
      received += 1;
    });
    const count = DOMAIN_EVENTS_BATCH * 2 + 1;
    Array.from({ length: count }, (_, index) =>
      outbox.append({
        event: published(`p${index}`),
        subjectKey: null,
        tenantId: OWNER.tenantId,
      }),
    );

    // when
    await service.drain();

    // then
    expect(received).toBe(count);
    expect(outbox.handled()).toHaveLength(count);
  });

  test('Given a drain in progress, when another one is asked, then it runs after the first instead of beside it', async () => {
    // given
    const { outbox, service } = setup();
    let inFlight = 0;
    let maxInFlight = 0;
    service.on('PlanPublished', async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
    });
    outbox.append({
      event: published('a'),
      subjectKey: null,
      tenantId: OWNER.tenantId,
    });

    // when
    const first = service.drain();
    outbox.append({
      event: published('b'),
      subjectKey: null,
      tenantId: OWNER.tenantId,
    });
    await Promise.all([first, service.drain()]);
    await service.drain();

    // then
    expect(maxInFlight).toBe(1);
    expect(outbox.handled()).toEqual([1, 2]);
  });

  test('Given events about two tickets, when the timeline of one is asked, then only its readable events come, newest first', async () => {
    // given
    const { outbox, service } = setup();
    outbox.append(
      { event: statusChanged('t1'), subjectKey: 'PAY-1', tenantId: OWNER.tenantId },
      { event: statusChanged('t2'), subjectKey: 'PAY-2', tenantId: OWNER.tenantId },
      { event: published('plan'), subjectKey: 'PAY-1', tenantId: OWNER.tenantId },
    );

    // when
    const timeline = await service.timelineOf(
      OWNER,
      'PAY-1',
      ['TicketStatusChanged', 'PlanPublished'],
      10,
    );

    // then
    expect(timeline.map(({ id }) => id)).toEqual([3, 1]);
  });
});

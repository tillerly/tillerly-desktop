import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { DomainEventMapper } from '../../src/domain-events/domain-event.mapper';
import type { DomainEventsService } from '../../src/domain-events/domain-events.service';
import { PrismaDomainEventWriter } from '../../src/domain-events/prisma/prisma-domain-event.writer';
import type { PrismaTransactionClient } from '../../src/prisma/prisma.types';
import { developer, migratedDatabase, type TestDatabase } from './database';

// The outbox on a migrated PostgreSQL database: an event commits with its fact, and a failed write
// leaves neither; a write in a transaction another module opened is dispatched after its commit, on
// the service's own client, and nothing after a rollback; `markHandled` keeps the first time; a
// ticket's timeline holds only its events, newest first, the names it does not show taking none of
// its limit.
let db: TestDatabase;

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

const published = (planId: string) => ({
  subjectKey: null,
  tenantId: developer.tenantId,
  event: { name: 'PlanPublished' as const, payload: { planId } },
});

describe('The outbox, on a migrated PostgreSQL database', () => {
  test('Given a write that announces an event, when its transaction commits, then the event is pending with it', async () => {
    // when
    const value = await db.writer.transaction(async (tx) => {
      await tx.harness.create({ data: { key: 'committed', name: 'Committed', description: '' } });
      return { value: 'done', events: [published('p1')] };
    });

    // then
    expect(value).toBe('done');
    expect(await db.prisma.harness.count({ where: { key: 'committed' } })).toBe(1);
    expect((await db.outbox.pending(0, 10)).map((stored) => stored.event)).toContainEqual(
      published('p1').event,
    );
  });

  test('Given a write that fails after its statements, when its transaction rolls back, then neither the fact nor its event remains', async () => {
    // when
    const write = db.writer.transaction(async (tx) => {
      await tx.harness.create({ data: { key: 'rolled-back', name: 'One', description: '' } });
      await tx.harness.create({ data: { key: 'rolled-back', name: 'Two', description: '' } });
      return { value: undefined, events: [published('p-rolled-back')] };
    });

    // then
    await expect(write).rejects.toThrow();
    expect(await db.prisma.harness.count({ where: { key: 'rolled-back' } })).toBe(0);
    expect(
      await db.prisma.domainEvent.count({
        where: { payload: { path: ['payload', 'planId'], equals: 'p-rolled-back' } },
      }),
    ).toBe(0);
  });

  test("Given a write in a transaction another module opened, when that transaction commits, then the dispatch starts after the commit, on the service's own client, and reads the event", async () => {
    // given: a dispatch that records the client it reaches and whether the outbox shows the event
    const reached: PrismaTransactionClient[] = [];
    const seen: Promise<number>[] = [];
    const joined = { payload: { path: ['payload', 'planId'], equals: 'p-joined' } };
    const events = {
      dispatch: () => {
        reached.push(db.transactions.client());
        seen.push(db.prisma.domainEvent.count({ where: joined }));
      },
    } as unknown as DomainEventsService;
    const writer = new PrismaDomainEventWriter(
      db.transactions,
      new DomainEventMapper(new JsonUtils()),
      events,
    );

    // when: the event is written in the outer transaction, which goes on before it commits
    await db.transactions.run(async () => {
      await writer.transaction(async () => ({ value: undefined, events: [published('p-joined')] }));
      expect(reached).toHaveLength(0);
    });

    // then
    expect(reached).toEqual([db.prisma]);
    expect(await Promise.all(seen)).toEqual([1]);
  });

  test('Given a write in a transaction that then fails, when it rolls back, then nothing is dispatched', async () => {
    // given
    let dispatched = 0;
    const writer = new PrismaDomainEventWriter(
      db.transactions,
      new DomainEventMapper(new JsonUtils()),
      { dispatch: () => void (dispatched += 1) } as unknown as DomainEventsService,
    );

    // when
    const failed = db.transactions.run(async () => {
      await writer.transaction(async () => ({ value: undefined, events: [published('p-failed')] }));
      throw new Error('rolled back');
    });

    // then
    await expect(failed).rejects.toThrow('rolled back');
    expect(dispatched).toBe(0);
  });

  test('Given an event handled once, when it is marked again, then its first time is kept', async () => {
    // given
    await db.writer.transaction(async () => ({ value: undefined, events: [published('p-twice')] }));
    const [stored] = (await db.outbox.pending(0, 100)).filter(
      (pending) =>
        pending.event?.name === 'PlanPublished' && pending.event.payload.planId === 'p-twice',
    );
    const first = new Date('2026-10-02T10:00:00Z');

    // when
    await db.outbox.markHandled([stored?.id ?? 0], first);
    await db.outbox.markHandled([stored?.id ?? 0], new Date('2026-10-02T11:00:00Z'));

    // then
    const row = await db.prisma.domainEvent.findUniqueOrThrow({ where: { id: stored?.id ?? 0 } });
    expect(row.handledAt).toEqual(first);
    expect((await db.outbox.pending(0, 100)).map((pending) => pending.id)).not.toContain(
      stored?.id,
    );
  });

  test('Given events of two tickets, when the timeline of one is read, then only its events come, newest first', async () => {
    // given
    const statusOf = (ticketId: string, key: string) => ({
      subjectKey: key,
      tenantId: developer.tenantId,
      event: {
        name: 'TicketStatusChanged' as const,
        payload: { ticketId, projectId: 'p', status: 'pr_open' as const },
      },
    });
    await db.writer.transaction(async () => ({
      value: undefined,
      events: [statusOf('a', 'PAY-1'), statusOf('b', 'PAY-2'), statusOf('c', 'PAY-1')],
    }));

    // when
    const timeline = await db.outbox.bySubject(developer, 'PAY-1', 10);

    // then
    expect(
      timeline.map(
        (stored) => stored.event?.name === 'TicketStatusChanged' && stored.event.payload.ticketId,
      ),
    ).toEqual(['c', 'a']);
  });

  test('Given a ticket whose newest events are of a name its timeline does not show, when its timeline is read, then only the names asked come and the others take none of its limit', async () => {
    // given
    const shown = {
      subjectKey: 'PAY-7',
      tenantId: developer.tenantId,
      event: {
        name: 'TicketStatusChanged' as const,
        payload: { ticketId: 'shown', projectId: 'p', status: 'pr_open' as const },
      },
    };
    const hidden = {
      subjectKey: 'PAY-7',
      tenantId: developer.tenantId,
      event: {
        name: 'HeadCommitChanged' as const,
        payload: { ticketId: 'hidden', projectId: 'p', commit: 'abc123' },
      },
    };
    await db.writer.transaction(async () => ({
      value: undefined,
      events: [shown, hidden, hidden],
    }));

    // when
    const timeline = await db.outbox.timeline(developer, 'PAY-7', ['TicketStatusChanged'], 1);

    // then
    expect(timeline.map((stored) => stored.event?.name)).toEqual(['TicketStatusChanged']);
  });
});

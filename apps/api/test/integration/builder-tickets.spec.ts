import { PeriodSqlUtils } from '../../src/prisma/utils/period-sql.utils';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { BuilderTicketMapper } from '../../src/builder/builder-ticket.mapper';
import { PrismaBuilderTicketRepository } from '../../src/builder/prisma/prisma-builder-ticket.repository';
import { BuilderFlowUtils } from '../../src/builder/utils/builder-flow.utils';
import { BuilderTimelineUtils } from '../../src/builder/utils/builder-timeline.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
import { createProject, migratedDatabase, type TestDatabase, developer } from './database';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// The Builder tickets' repository on a migrated PostgreSQL database: ten Starts of one key at once
// write exactly one row, the others told it is taken; a new ticket has its seven Steps, the plan
// running; a reaction moves its Steps and the ticket together; a Step's detail is merged.
let db: TestDatabase;
let repository: PrismaBuilderTicketRepository;
let projectId: string;
const flow = new BuilderFlowUtils(new OptionalUtils());

// A Builder ticket that must exist: the test fails here when it does not.
const read = async (id: string) => {
  const ticket = await repository.findById(developer, id);
  expect(ticket).not.toBeNull();
  return ticket ?? raiseMissing(id);
};

const raiseMissing = (id: string): never => {
  throw new Error(`Builder ticket ${id} is missing`);
};

beforeAll(async () => {
  db = await migratedDatabase();
  repository = new PrismaBuilderTicketRepository(
    db.prisma,
    new BuilderTicketMapper(
      new JsonUtils(),
      new BuilderTimelineUtils(),
      new TicketSessionsUtils(),
      new OwnerUtils(),
    ),
    flow,
    new PrismaErrorsUtils(),
    new PrismaTransactions(db.prisma, new PrismaErrorsUtils(), new TransactionPauseUtils()),
    db.writer,
    new PeriodSqlUtils(),
  );
  projectId = (await createProject(db.prisma)).id;
}, 60_000);

afterAll(() => db.close());

describe('The Builder tickets, on a migrated PostgreSQL database', () => {
  test('Given ten Starts of one key at once, when they write the ticket, then exactly one wins and the others are told it is taken', async () => {
    // when
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        repository.create({
          owner: developer,
          key: 'PAY-10',
          summary: 'Ten at once',
          projectId,
          origin: 'started',
          planTicketId: null,
        }),
      ),
    );

    // then
    const ids = results.flatMap((result) =>
      result.status === 'fulfilled' && result.value ? [result.value] : [],
    );
    expect(ids).toHaveLength(1);
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    expect(await db.prisma.builderTicket.count({ where: { key: 'PAY-10' } })).toBe(1);
  });

  test('Given a new ticket, when it is read, then it has its seven Steps, the plan running', async () => {
    // given
    const id =
      (await repository.create({
        owner: developer,
        key: 'PAY-11',
        summary: 'New',
        projectId,
        origin: 'started',
        planTicketId: null,
      })) ?? '';

    // when
    const ticket = await repository.findById(developer, id);

    // then
    expect(ticket?.steps.map((step) => `${step.step}:${step.state}`).sort()).toEqual([
      'ci:pending',
      'merge:pending',
      'plan:running',
      'publish:pending',
      'pull_request:pending',
      'qa:pending',
      'resolve:pending',
    ]);
  });

  test('Given a reaction, when it is applied, then its Steps and the ticket move together, the detail merged', async () => {
    // given
    const id =
      (await repository.create({
        owner: developer,
        key: 'PAY-12',
        summary: 'Moves',
        projectId,
        origin: 'started',
        planTicketId: null,
      })) ?? '';
    const ticket = await read(id);
    const at = new Date('2026-10-02T10:00:00Z');

    // when
    await repository.apply({
      ticket,
      reaction: flow.onTicketStatusChanged(ticket, 'declined'),
      at,
    });
    const moved = await read(id);

    // then
    expect(moved.status).toBe('declined');
    expect(moved.closedAt).toEqual(at);
    expect(flow.stepOf(moved, 'pull_request').state).toBe('closed');
    expect(flow.stepOf(moved, 'merge').finishedAt).toEqual(at);
  });

  test('Given a Step with a detail, when another reaction adds to it, then both are kept', async () => {
    // given
    const id =
      (await repository.create({
        owner: developer,
        key: 'PAY-13',
        summary: 'Detail',
        projectId,
        origin: 'started',
        planTicketId: null,
      })) ?? '';
    const at = new Date('2026-10-02T10:00:00Z');
    await repository.apply({
      ticket: await read(id),
      reaction: {
        changes: [{ step: 'ci', state: 'waiting', detail: { commit: 'abc' }, newAttempt: true }],
      },
      at,
    });

    // when
    await repository.apply({
      ticket: await read(id),
      reaction: { changes: [{ step: 'ci', state: 'failed', detail: { error: 'red' } }] },
      at,
    });

    // then
    const ci = flow.stepOf(await read(id), 'ci');
    expect(ci.detail).toEqual({ commit: 'abc', error: 'red' });
    expect(ci.attempt).toBe(1);
  });
});

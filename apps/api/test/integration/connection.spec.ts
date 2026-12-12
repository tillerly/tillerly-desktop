import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { migratedDatabase, type TestDatabase, developer } from './database';

// The pool of connections on a migrated PostgreSQL database (D109, D111): a write by another caller
// during an interactive transaction survives its rollback and does not see its rows; a read
// meanwhile does not wait, and sees nothing until the commit; two units of work that each read what
// the other writes both commit, PostgreSQL refusing one and `PrismaTransactions` running it again,
// in three attempts; what a unit of work runs after its commit, failing as a conflict would, goes
// to the caller and is not run again.
let db: TestDatabase;

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
// A moment the test says has come.
const signal = () => {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve: () => resolve() };
};
const names = async () =>
  (await db.prisma.domainEvent.findMany({ select: { name: true }, orderBy: { id: 'asc' } })).map(
    (row) => row.name,
  );
const event = (name: string) => ({
  data: { tenantId: developer.tenantId, name, payload: {} },
});

// How long each unit of work waits between its read and its write.
const WORK_MS = 80;

// A pause after a conflict longer than a unit of work: the refused one runs again once the other has
// committed. The service's pause is at random below 20 ms, so a test machine under load could start
// the second attempt before that commit, and be refused once more (4 attempts instead of 3).
class PauseLongerThanTheWork extends TransactionPauseUtils {
  override lengthAfter(): number {
    return WORK_MS * 2;
  }
}

describe('A pool of connections, on a migrated PostgreSQL database (D109, D111)', () => {
  test('Given an interactive transaction that rolls back, when another caller writes meanwhile, then that write is kept and only the transaction is undone', async () => {
    // given: a transaction that writes, stays open, then fails
    const failed = db.prisma
      .$transaction(async (tx) => {
        await tx.domainEvent.create(event('inside'));
        await pause(150);
        throw new Error('rolled back');
      })
      .catch((error: Error) => error.message);
    await pause(30);

    // when: another caller writes and reads while it is open
    const seenMeanwhile = db.prisma.domainEvent.create(event('outside')).then(() => names());

    // then
    expect(await failed).toBe('rolled back');
    expect(await seenMeanwhile).toEqual(['outside']);
    expect(await names()).toEqual(['outside']);
  });

  test('Given an interactive transaction that commits, when another caller reads meanwhile, then the read does not wait and sees nothing of it until the commit', async () => {
    // given
    await db.prisma.domainEvent.deleteMany();
    const written = signal();
    const read = signal();
    const committed = db.prisma.$transaction(async (tx) => {
      await tx.domainEvent.create(event('committed'));
      written.resolve();
      await read.promise;
    });
    await written.promise;

    // when: the transaction is held open until the read answered
    const meanwhile = await names();
    read.resolve();
    await committed;

    // then
    expect(meanwhile).toEqual([]);
    expect(await names()).toEqual(['committed']);
  });

  test('Given two units of work that each read what the other writes, when they run at the same time, then PostgreSQL refuses one and it runs again, seeing the first: both commit, as if one after the other', async () => {
    // given: each counts the events, waits, then writes one named after its count
    await db.prisma.domainEvent.deleteMany();
    const transactions = new PrismaTransactions(
      db.prisma,
      new PrismaErrorsUtils(),
      new PauseLongerThanTheWork(),
    );
    let attempts = 0;
    const work = () =>
      transactions.run(async () => {
        attempts += 1;
        const tx = transactions.client();
        const count = await tx.domainEvent.count();
        await pause(WORK_MS);
        await tx.domainEvent.create(event(`after-${count}`));
      });

    // when
    const results = await Promise.allSettled([work(), work()]);

    // then: Serializable saw the conflict, and the retry read the first one's row
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    expect((await names()).toSorted()).toEqual(['after-0', 'after-1']);
    expect(attempts).toBe(3);
  });

  test('Given a unit of work that committed, when what it asked to run after the commit fails as a conflict would, then the failure goes to the caller and the work does not run again', async () => {
    // given
    const transactions = new PrismaTransactions(
      db.prisma,
      new PrismaErrorsUtils(),
      new TransactionPauseUtils(),
    );
    const conflict = Object.assign(new Error('after the commit'), {
      name: 'DriverAdapterError',
      cause: { kind: 'TransactionWriteConflict' },
    });
    let attempts = 0;

    // when
    const outcome = transactions
      .run(async () => {
        attempts += 1;
        transactions.afterCommit(() => {
          throw conflict;
        });
        await transactions.client().domainEvent.create(event('once'));
      })
      .catch((error: Error) => error.message);

    // then
    expect(await outcome).toBe('after the commit');
    expect(attempts).toBe(1);
    expect((await names()).filter((name) => name === 'once')).toHaveLength(1);
  });
});

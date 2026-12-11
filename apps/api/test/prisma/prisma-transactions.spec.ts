import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Prisma } from '../../src/generated/prisma/client';
import { TRANSACTION_ATTEMPTS } from '../../src/prisma/prisma.constants';
import { BusyTryAgain } from '../../src/prisma/prisma.errors';
import type { PrismaService } from '../../src/prisma/prisma.service';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import type { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';

// The retry of PrismaTransactions on a database that refuses some attempts: PostgreSQL's conflicts
// themselves are met in joins-at-once.spec.ts.

const conflict = () =>
  new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: '7.10.0' });

// A database whose transactions fail with these failures, one per attempt, then commit; and the
// pauses taken, by the conflicts counted before each.
const transactionsFailing = (failures: readonly Error[]) => {
  const left = [...failures];
  const attempts = { count: 0 };
  const prisma = {
    $transaction: (work: (client: unknown) => Promise<unknown>) => {
      attempts.count += 1;
      const failure = left.shift();
      return failure === undefined ? work({}) : Promise.reject(failure);
    },
  } as unknown as PrismaService;
  const paused: number[] = [];
  const pauses = {
    after: (conflicts: number) => {
      paused.push(conflicts);
      return Promise.resolve();
    },
  } as unknown as TransactionPauseUtils;
  return {
    transactions: new PrismaTransactions(prisma, new PrismaErrorsUtils(), pauses),
    attempts,
    paused,
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PrismaTransactions: a transaction PostgreSQL refuses for a conflict (D111, D122)', () => {
  test('Given two conflicts, when the transaction runs, then it pauses after each, longer the more it conflicted, and the third attempt commits', async () => {
    // given
    const { transactions, attempts, paused } = transactionsFailing([conflict(), conflict()]);

    // when
    const result = await transactions.run(() => Promise.resolve('committed'));

    // then
    expect({ result, attempts: attempts.count, paused }).toEqual({
      result: 'committed',
      attempts: 3,
      paused: [1, 2],
    });
  });

  test(`Given a conflict at each of its ${TRANSACTION_ATTEMPTS} attempts, when the transaction runs, then the caller is answered BUSY_TRY_AGAIN, never the database's failure`, async () => {
    // given
    const warned = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { transactions, attempts, paused } = transactionsFailing(
      Array.from({ length: TRANSACTION_ATTEMPTS }, conflict),
    );

    // when
    const running = transactions.run(() => Promise.resolve('committed'));

    // then: no pause after the last
    await expect(running).rejects.toBeInstanceOf(BusyTryAgain);
    expect({ attempts: attempts.count, paused: paused.length }).toEqual({
      attempts: TRANSACTION_ATTEMPTS,
      paused: TRANSACTION_ATTEMPTS - 1,
    });
    expect(warned).toHaveBeenCalledWith(
      `A transaction conflicted ${TRANSACTION_ATTEMPTS} times: answered BUSY_TRY_AGAIN`,
    );
  });

  test("Given a failure other than a conflict, when the transaction runs, then it is the caller's at once, with no pause", async () => {
    // given
    const failure = new Error('Connection terminated unexpectedly');
    const { transactions, attempts, paused } = transactionsFailing([failure]);

    // when
    const running = transactions.run(() => Promise.resolve('committed'));

    // then
    await expect(running).rejects.toBe(failure);
    expect({ attempts: attempts.count, paused }).toEqual({ attempts: 1, paused: [] });
  });
});

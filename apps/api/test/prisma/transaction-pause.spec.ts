import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  TRANSACTION_PAUSE_FIRST_MS,
  TRANSACTION_PAUSE_MOST_MS,
} from '../../src/prisma/prisma.constants';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';

// Proves the pause of a transaction after a conflict (D122): its bound doubling from the first and
// never above the most, and a pause the share of the bound chance draws.
const pauses = new TransactionPauseUtils();

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TransactionPauseUtils: the pause of a transaction after a conflict (D122)', () => {
  test('Given a transaction that conflicted once, then twice, then three times, then its bound doubles from the first', () => {
    expect([1, 2, 3].map((conflicts) => pauses.boundAfter(conflicts))).toEqual([
      TRANSACTION_PAUSE_FIRST_MS,
      TRANSACTION_PAUSE_FIRST_MS * 2,
      TRANSACTION_PAUSE_FIRST_MS * 4,
    ]);
  });

  test('Given a transaction that conflicted many times, then its bound is never above the most', () => {
    expect(pauses.boundAfter(30)).toBe(TRANSACTION_PAUSE_MOST_MS);
  });

  test('Given the draws of chance, when a pause is chosen, then it is that share of the bound', () => {
    // given
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.5);

    // when
    const lengths = [pauses.lengthAfter(2), pauses.lengthAfter(2)];

    // then: two transactions that conflicted alike wait differently
    expect(lengths).toEqual([0, TRANSACTION_PAUSE_FIRST_MS]);
  });
});

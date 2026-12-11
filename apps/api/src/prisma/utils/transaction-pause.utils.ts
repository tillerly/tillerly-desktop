import { setTimeout } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import { TRANSACTION_PAUSE_FIRST_MS, TRANSACTION_PAUSE_MOST_MS } from '../prisma.constants';

// The pause of a transaction PostgreSQL refused for a conflict, before it runs again (D122):
// the transactions that conflicted, run again at once, conflicted again.
@Injectable()
export class TransactionPauseUtils {
  // Waits after the transaction's nth conflict.
  async after(conflicts: number): Promise<void> {
    await setTimeout(this.lengthAfter(conflicts));
  }

  // At random below the bound, so that no two transactions wait alike.
  lengthAfter(conflicts: number): number {
    return Math.random() * this.boundAfter(conflicts);
  }

  // The first bound, doubled for each conflict after the first, never above the most.
  boundAfter(conflicts: number): number {
    return Math.min(TRANSACTION_PAUSE_MOST_MS, TRANSACTION_PAUSE_FIRST_MS * 2 ** (conflicts - 1));
  }
}

import type { PrismaTransactionClient } from './prisma.types';

// The transaction open in a call (PrismaTransactions): its client, and the work to run once the
// outermost transaction committed.
export interface OpenTransaction {
  client: PrismaTransactionClient;
  committed: (() => void)[];
}

// A transaction that committed: what its work answered, and the work it asked to run after.
export interface CommittedTransaction<T> {
  result: T;
  committed: (() => void)[];
}

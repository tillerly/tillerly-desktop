import type { Prisma } from '../generated/prisma/client';

// A client a repository writes with: the service's own, or one of its interactive transactions.
export type PrismaTransactionClient = Prisma.TransactionClient;

import type { Prisma } from '../../../generated/prisma/client';

// The tickets whose builds the sync follows, stated once for both of its reads.
export const FOLLOWED = {
  status: 'pr_open' as const,
  headCommit: { not: null },
  project: { remoteUrl: { not: null } },
} satisfies Prisma.TicketWhereInput;

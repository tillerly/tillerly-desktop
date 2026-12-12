import type { Prisma } from '../../../generated/prisma/client';
import { PULL_REQUEST_OPEN } from '../../work.constants';

// The tickets whose builds the sync follows, stated once for both of its reads.
export const FOLLOWED = {
  status: PULL_REQUEST_OPEN,
  headCommit: { not: null },
  project: { remoteUrl: { not: null } },
} satisfies Prisma.TicketWhereInput;

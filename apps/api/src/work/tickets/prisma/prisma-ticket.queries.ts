import type { Prisma } from '../../../generated/prisma/client';
import { FOLLOWED_ON_TRACKER } from '../../work.constants';

// The tickets' queries, stated once: the index that holds one open ticket per branch (D136), and
// the tickets each follow-up loop works on — the pull requests to sync and to review, the tickets
// waiting for answers.
//
// One open ticket per branch in an organization (D136): the partial unique index, hand-written in its
// migration, whose collision a claim reads as TICKET_BRANCH_HELD.
export const ONE_OPEN_TICKET_PER_BRANCH = 'tickets_one_open_per_branch';

// The resolvers' projects whose comments and answers are followed.
const FOLLOWING = {
  configurations: { some: { actor: { type: 'resolver' as const }, followComments: true } },
};

// The work of each loop, stated once: which organizations have some, and the rows of one of them.
export const TO_SYNC = {
  status: { in: ['pushed' as const, 'pr_open' as const] },
  project: { codeHostRepo: { not: null } },
} satisfies Prisma.TicketWhereInput;

export const TO_REVIEW = {
  status: 'pr_open' as const,
  pullRequestId: { not: null },
  project: { enabled: true, present: true, codeHostRepo: { not: null }, ...FOLLOWING },
} satisfies Prisma.TicketWhereInput;

export const WAITING_FOR_ANSWERS = {
  status: { in: [...FOLLOWED_ON_TRACKER] },
  project: { enabled: true, present: true, ...FOLLOWING },
} satisfies Prisma.TicketWhereInput;

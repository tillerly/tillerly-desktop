import type { Prisma } from '../../../generated/prisma/client';
import { FOLLOWED_ON_TRACKER, PULL_REQUEST_FOLLOWED } from '../../work.constants';

// The tickets' queries, stated once: the index that holds one open ticket per branch (D136), and
// the tickets each follow-up loop works on — the pull requests the watch follows, the tickets
// waiting for answers.
//
// One open ticket per branch in an organization (D136): the partial unique index, hand-written in its
// migration, whose collision a claim reads as TICKET_BRANCH_HELD.
export const ONE_OPEN_TICKET_PER_BRANCH = 'tickets_one_open_per_branch';

// A resolver's configuration of a project that follows its comments and answers.
export const FOLLOWS_COMMENTS = {
  actor: { type: 'resolver' as const },
  followComments: true,
} satisfies Prisma.ProjectConfigurationWhereInput;

// The work of each loop, stated once: which organizations have some, and the rows of one of them.
// The pull request watch's (D192): every ticket whose pull request is followed, of any project with
// a repository; whose comments are listened to is a rule of the review listener, on the record.
export const TO_SYNC = {
  status: { in: Array.from(PULL_REQUEST_FOLLOWED) },
  project: { codeHostRepo: { not: null } },
} satisfies Prisma.TicketWhereInput;

export const WAITING_FOR_ANSWERS = {
  status: { in: Array.from(FOLLOWED_ON_TRACKER) },
  project: { enabled: true, present: true, configurations: { some: FOLLOWS_COMMENTS } },
} satisfies Prisma.TicketWhereInput;

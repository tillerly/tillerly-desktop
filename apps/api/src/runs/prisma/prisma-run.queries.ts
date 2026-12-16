import type { Prisma } from '../../generated/prisma/client';
import { ACTIVE_RUN_STATUSES } from '../runs.constants';
import { TRIAGE_ACTOR_TYPE } from '../views/views.constants';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The where fragments of the runs that are no mapper's: shared by the run repositories, stated once.

// The where fragments of the runs that no mapper owns, stated once for the run repositories: an
// active run, a triage the Triage page shows, a member's queued runs.
//
// A run waiting for its slot, or holding it.
export const ACTIVE = { in: [...ACTIVE_RUN_STATUSES] };

// The triages the Triage page shows: not deleted from it.
export const SHOWN_TRIAGE = {
  actor: { type: TRIAGE_ACTOR_TYPE },
  removedAt: null,
} satisfies Prisma.RunWhereInput;

// A run whose person has not paused their sessions (D204): none started before they choose, or their
// pause ended.
export const NOT_PAUSED = {
  member: { user: { OR: [{ settings: { is: null } }, { settings: { is: { pausedAt: null } } }] } },
} satisfies Prisma.RunWhereInput;

// The runs running now of these members: a person's, in every tenant of theirs.
export const runningOf = (owners: readonly OwnerRef[]): Prisma.RunWhereInput => ({
  status: 'running',
  memberId: { in: owners.map(({ memberId }) => memberId) },
});

// The member's runs still queued.
export const queuedOf = ({ tenantId, memberId }: OwnerRef): Prisma.RunWhereInput => ({
  tenantId,
  memberId,
  status: 'queued',
});

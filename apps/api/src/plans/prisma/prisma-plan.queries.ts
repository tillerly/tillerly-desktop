import type { Prisma } from '../../generated/prisma/client';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The where clauses a write of Planning's Prisma repositories finds its plan by: a plan held for
// its owner, and a plan whose drafts may change.
//
// A plan held for a write of its owner: still theirs, in their organization. A write of its old
// owner landing as a Reassign moved it matches nothing.
export const heldPlanWhere = ({ tenantId, memberId }: OwnerRef, id: string) =>
  ({ id, tenantId, ownerId: memberId }) satisfies Prisma.PlanWhereInput;

// The same, for a draft: and not while it is being published, the publisher's until it ends.
export const editablePlanWhere = (owner: OwnerRef, id: string) =>
  ({ ...heldPlanWhere(owner, id), status: { not: 'publishing' } }) satisfies Prisma.PlanWhereInput;

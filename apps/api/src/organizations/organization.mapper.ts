import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { OrganizationInput } from './organizations.interface';
import type { OrganizationViewRow } from './prisma/prisma-organization.types';
import type { OrganizationView } from './organizations.types';

// An organization between its row and its view: what is selected, what is written — of its tenant's
// id —, and its creation as an ISO string.
export const organizationViewSelect = {
  id: true,
  name: true,
  createdAt: true,
} satisfies Prisma.OrganizationSelect;

@Injectable()
export class OrganizationMapper {
  // Its tenant made first, of the same id; its kind is the column's default, which its CHECK holds.
  toCreateData({ id, name }: OrganizationInput): Prisma.OrganizationUncheckedCreateInput {
    return { id, name };
  }

  toView({ createdAt, ...row }: OrganizationViewRow): OrganizationView {
    return { ...row, createdAt: createdAt.toISOString() };
  }
}

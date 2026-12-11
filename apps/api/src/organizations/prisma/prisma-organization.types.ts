import type { Prisma } from '../../generated/prisma/client';
import type { organizationViewSelect } from '../organization.mapper';

export type OrganizationViewRow = Prisma.OrganizationGetPayload<{
  select: typeof organizationViewSelect;
}>;

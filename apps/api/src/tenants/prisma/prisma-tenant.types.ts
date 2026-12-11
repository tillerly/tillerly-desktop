import type { Prisma } from '../../generated/prisma/client';
import type { tenantCreatedAtSelect, tenantRefSelect, workTenantSelect } from '../tenant.mapper';

export type TenantRefRow = Prisma.TenantGetPayload<{ select: typeof tenantRefSelect }>;

export type TenantCreatedAtRow = Prisma.TenantGetPayload<{ select: typeof tenantCreatedAtSelect }>;

export type WorkTenantRow = Prisma.TenantGetPayload<{ select: typeof workTenantSelect }>;

import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { TenantRef } from '../tenancy/tenancy.interface';
import type { TenantCreatedAtRow, TenantRefRow, WorkTenantRow } from './prisma/prisma-tenant.types';
import type { TenantKind } from './tenants.types';
import { PERSONAL_TENANT_NAME } from '@tillerly/runner/protocol/tenants/tenants.constants';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';

// The tenants (D174) between their rows and the code: what is selected of one, its reference, its
// creation as an ISO string, what a person's Runner names it by, and what is written.
export const tenantRefSelect = { id: true } satisfies Prisma.TenantSelect;

export const tenantCreatedAtSelect = { createdAt: true } satisfies Prisma.TenantSelect;

// A tenant as a person's Runner names it: its organization's name, if it is one.
export const workTenantSelect = {
  id: true,
  organization: { select: { name: true } },
} satisfies Prisma.TenantSelect;

// A tenant's row and the reference the code passes (TenantRef), both ways.
@Injectable()
export class TenantMapper {
  toRef(row: TenantRefRow): TenantRef {
    return { tenantId: row.id };
  }

  toCreatedAt(row: TenantCreatedAtRow): string {
    return row.createdAt.toISOString();
  }

  // Its organization's name, or "Personal" for a person's own.
  toWorkTenant(row: WorkTenantRow): WorkTenant {
    return { id: row.id, name: row.organization?.name ?? PERSONAL_TENANT_NAME };
  }

  toCreateData(kind: TenantKind): Prisma.TenantUncheckedCreateInput {
    return { kind };
  }

  toEnsureData({ tenantId }: TenantRef, kind: TenantKind): Prisma.TenantUncheckedCreateInput {
    return { id: tenantId, kind };
  }
}

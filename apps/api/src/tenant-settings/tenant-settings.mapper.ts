import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { LogRetention } from './tenant-settings.interface';
import type { UpdateTenantSettingsBody, TenantSettingsView } from './tenant-settings.types';
import type { LogRetentionRow, TenantSettingsViewRow } from './prisma/prisma-tenant-settings.types';

// A tenant's settings between their row and the service (D119): their view, a tenant's log
// retention, and what a change writes.
export const tenantSettingsViewSelect = {
  logRetentionDays: true,
} satisfies Prisma.TenantSettingsSelect;

export const logRetentionSelect = {
  tenantId: true,
  logRetentionDays: true,
} satisfies Prisma.TenantSettingsSelect;

@Injectable()
export class TenantSettingsMapper {
  toView({ logRetentionDays }: TenantSettingsViewRow): TenantSettingsView {
    return { logRetentionDays };
  }

  toLogRetention({ tenantId, logRetentionDays }: LogRetentionRow): LogRetention {
    return { tenantId, logRetentionDays };
  }

  toUpdateData({
    logRetentionDays,
  }: UpdateTenantSettingsBody): Prisma.TenantSettingsUpdateManyMutationInput {
    return { logRetentionDays };
  }
}

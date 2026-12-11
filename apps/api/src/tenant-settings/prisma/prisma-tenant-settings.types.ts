import type { Prisma } from '../../generated/prisma/client';
import type { logRetentionSelect, tenantSettingsViewSelect } from '../tenant-settings.mapper';

export type TenantSettingsViewRow = Prisma.TenantSettingsGetPayload<{
  select: typeof tenantSettingsViewSelect;
}>;

export type LogRetentionRow = Prisma.TenantSettingsGetPayload<{
  select: typeof logRetentionSelect;
}>;

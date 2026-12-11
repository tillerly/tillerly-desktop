import { z } from 'zod';
import { MAX_LOG_RETENTION_DAYS, MIN_LOG_RETENTION_DAYS } from './tenant-settings.constants';

// What an organization admin, or a personal tenant's owner, changes of the tenant's settings (D119).
export const updateTenantSettingsBodySchema = z.object({
  logRetentionDays: z.number().int().min(MIN_LOG_RETENTION_DAYS).max(MAX_LOG_RETENTION_DAYS),
});

// What holds for everyone in a tenant (D119), as Settings › Organization shows it.
export const tenantSettingsViewSchema = z.object({
  // How many days after a run finishes its log is kept.
  logRetentionDays: z.number(),
});

import type { z } from 'zod';
import type {
  updateTenantSettingsBodySchema,
  tenantSettingsViewSchema,
} from './tenant-settings.validators';

export type UpdateTenantSettingsBody = z.infer<typeof updateTenantSettingsBodySchema>;

export type TenantSettingsView = z.infer<typeof tenantSettingsViewSchema>;

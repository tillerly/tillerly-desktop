import { inTenant } from '@/lib/query/tenant-key';

// In the tenant shown: a switch of tenant never shows another tenant's rows.
export const organizationSettingsKeys = {
  get all() {
    return inTenant(['organization-settings']);
  },
};

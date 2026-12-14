import { inTenant } from '@/lib/query/tenant-key';

// The key of the settings of Settings › Organization, in the tenant shown: a switch of tenant never
// shows another tenant's rows.
export const organizationSettingsKeys = {
  get all() {
    return inTenant(['organization-settings']);
  },
};

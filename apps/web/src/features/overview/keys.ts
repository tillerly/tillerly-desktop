import { inTenant } from '@/lib/query/tenant-key';

// In the tenant shown: a switch of tenant never shows another tenant's rows.
export const overviewKeys = {
  get all() {
    return inTenant(['overview']);
  },
  get alerts() {
    return inTenant(['overview', 'alerts']);
  },
};

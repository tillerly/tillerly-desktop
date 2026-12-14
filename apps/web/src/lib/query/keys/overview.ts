import { inTenant } from '@/lib/query/tenant-key';

// The keys of the alerts' read, in the tenant shown: a switch of tenant never shows another
// tenant's rows.
export const overviewKeys = {
  get all() {
    return inTenant(['overview']);
  },
  get alerts() {
    return inTenant(['overview', 'alerts']);
  },
};

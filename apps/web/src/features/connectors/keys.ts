import { inTenant } from '@/lib/query/tenant-key';

// In the tenant shown.
export const connectorKeys = {
  get all() {
    return inTenant(['connectors']);
  },
  get list() {
    return inTenant(['connectors', 'list']);
  },
};

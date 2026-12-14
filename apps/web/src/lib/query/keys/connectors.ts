import { inTenant } from '@/lib/query/tenant-key';

// The query keys of the connectors, under one root in the tenant shown.
//
// In the tenant shown.
export const connectorKeys = {
  get all() {
    return inTenant(['connectors']);
  },
  get list() {
    return inTenant(['connectors', 'list']);
  },
};

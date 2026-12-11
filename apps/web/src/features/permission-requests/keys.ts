import { inTenant } from '@/lib/query/tenant-key';

// Every key of the Permission requests under one root in the tenant shown: an answer reads
// them all again — the pending ones and every session's.
export const permissionRequestsKeys = {
  get all() {
    return inTenant(['permission-requests']);
  },
  get pending() {
    return inTenant(['permission-requests', 'pending']);
  },
  ofRun: (runId: string) => inTenant(['permission-requests', 'run', runId]),
};

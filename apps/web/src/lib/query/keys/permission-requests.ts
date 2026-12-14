import { inTenant } from '@/lib/query/tenant-key';

const ROOT = 'permission-requests';

// Every key of the Permission requests under one root in the tenant shown: an answer reads
// them all again — the pending ones and every session's.
export const permissionRequestsKeys = {
  get all() {
    return inTenant([ROOT]);
  },
  get pending() {
    return inTenant([ROOT, 'pending']);
  },
  ofRun: (runId: string) => inTenant([ROOT, 'run', runId]),
};

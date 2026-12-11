import { inTenant } from '@/lib/query/tenant-key';

// The triages of the Triage page, in the tenant shown. Its projects are the workspace's
// (workspaceKeys.projects).
export const triageKeys = {
  get all() {
    return inTenant(['triage']);
  },
  get list() {
    return inTenant(['triage', 'list']);
  },
};

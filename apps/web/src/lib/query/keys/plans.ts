import { inTenant } from '@/lib/query/tenant-key';

// The query keys of Planning: the plans, their list, a plan, who can take it, and the open epics.
//
// In the tenant shown.
export const planKeys = {
  get all() {
    return inTenant(['plans']);
  },
  get list() {
    return inTenant(['plans', 'list']);
  },
  detail: (id: string) => inTenant(['plans', 'detail', id]),
  // Who can take a plan (Reassign), read when its dialog opens.
  assignees: (id: string) => inTenant(['plans', 'assignees', id]),
  // Outside 'plans' on purpose: a write to a plan does not read the tracker's epics again.
  epics: (projectIds: readonly string[], search: string) =>
    inTenant(['plan-epics', Array.from(projectIds).sort().join(','), search]),
};

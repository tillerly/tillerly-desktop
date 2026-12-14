import { inTenant } from '@/lib/query/tenant-key';

// The keys of the harness feature's reads: the harnesses and the plan usage of each.
//
// In the tenant shown: a harness's configuration is the tenant's, beside the machine's facts
// that are the person's (D179), both read through the tenant's mount.
export const harnessKeys = {
  get all() {
    return inTenant(['harnesses']);
  },
  get list() {
    return inTenant(['harnesses', 'list']);
  },
  usage: (id: string) => inTenant(['harnesses', 'usage', id]),
};

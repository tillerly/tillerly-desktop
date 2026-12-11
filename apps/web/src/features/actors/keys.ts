import { inTenant } from '@/lib/query/tenant-key';

// In the tenant shown: every key read when asked, never at module load.
export const actorKeys = {
  get all() {
    return inTenant(['actors']);
  },
  get list() {
    return inTenant(['actors', 'list']);
  },
};

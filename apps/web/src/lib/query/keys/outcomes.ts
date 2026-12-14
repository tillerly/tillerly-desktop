import type { OutcomesQuery } from '@tillerly/contracts/outcomes/outcomes.types';
import { inTenant } from '@/lib/query/tenant-key';

// Outcomes' reads: one per scope, period, granularity and time zone asked, in the tenant shown.
// Nothing the dashboard writes invalidates them; they are read again on their cadence.
export const outcomesKeys = {
  get all() {
    return inTenant(['outcomes']);
  },
  view: (query: OutcomesQuery) => inTenant(['outcomes', query]),
};

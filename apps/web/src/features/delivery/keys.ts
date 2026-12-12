import { inTenant } from '@/lib/query/tenant-key';
import type { OpenHumanActionsFilter } from './delivery-filters';

// The keys of Work's reads, in the tenant shown: a resolvers' ticket, and the open and the done
// human actions.
export const deliveryKeys = {
  get all() {
    return inTenant(['delivery']);
  },
  // A resolvers' ticket, read when its menu on Work opens.
  ticket: (id: string) => inTenant(['delivery', 'tickets', id]),
  openHumanActions: (filter: OpenHumanActionsFilter) =>
    inTenant(['delivery', 'human-actions', 'open', filter]),
  get doneHumanActions() {
    return inTenant(['delivery', 'human-actions', 'done']);
  },
};

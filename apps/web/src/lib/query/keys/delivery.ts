import { inTenant } from '@/lib/query/tenant-key';
import type { HumanActionsQuery } from '@tillerly/contracts/work/human-actions/human-actions.types';

// Whose open human actions: an actor's slot, or every one.
export type OpenHumanActionsFilter = Pick<HumanActionsQuery, 'actorType' | 'slot'>;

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

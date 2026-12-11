import type { BuilderTicketStatus } from '@tillerly/contracts/builder/builder.types';
import { inTenant } from '@/lib/query/tenant-key';

// Every key written whole, under 'builder' (the no-spread rule), in the tenant shown.
export const builderKeys = {
  get all() {
    return inTenant(['builder']);
  },
  get lists() {
    return inTenant(['builder', 'list']);
  },
  list: (status: BuilderTicketStatus) => inTenant(['builder', 'list', status]),
  detail: (id: string) => inTenant(['builder', 'detail', id]),
  // The tickets of the projects, read from their trackers: the open ones.
  get projectTicketViews() {
    return inTenant(['builder', 'project-tickets']);
  },
};

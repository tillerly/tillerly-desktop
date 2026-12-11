import type { QueryKey } from '@tanstack/react-query';
import { shownTenant } from '@/lib/http/tenant';

// The root of every key of a read in a tenant (D174): the tenant shown, first, then the feature's
// own segments. A read of another tenant is another entry, so a switch never shows another tenant's
// rows, switching back finds its own at once, and a read that answers after a switch lands in its
// own tenant's entry. A read of the person's own (who is asking, their Runner) is the same in every
// tenant: its key has no tenant. A feature's key object reads it when a key is asked for — a getter
// or a function —, never at module load, when no tenant is shown yet.
export const inTenant = (segments: QueryKey): QueryKey => {
  const root: QueryKey = [shownTenant()];
  return root.concat(segments);
};

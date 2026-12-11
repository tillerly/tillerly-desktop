import type { MeTenantView, MeView } from '@tillerly/contracts/members/members.types';
import { accessIn, tenantOf } from '@/features/members';
import { tenantPathOf } from '@/lib/pages/tenant-paths';
import { HOME_OF, REACHES } from './nav';

// Work in: the page a person opens by working in another tenant of theirs — the same page when
// that tenant's kind has it (/t/A/plans → /t/B/plans), else that tenant's home. A tenant that is not
// theirs keeps the page asked, and the frame says it is not found.
export const workInPathOf = (me: MeView, tenantId: string, page: string): string => {
  const tenant = tenantOf(me, tenantId);
  if (tenant === null) {
    return tenantPathOf(tenantId, page);
  }
  const access = accessIn(me, tenant);
  return tenantPathOf(tenantId, REACHES[access](page) ? page : HOME_OF[access]);
};

// A tenant as the person reads it (D174): an organization by its name, their own as the word given
// (Personal); the word "tenant" is never on screen.
export const tenantNameOf = (tenant: MeTenantView, personal: string): string =>
  tenant.name ?? personal;

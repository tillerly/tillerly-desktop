import type { MeTenantView, MeView } from '@tillerly/contracts/members/members.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import { accessOf, type Access } from './access';

// A person's tenants (D174) — their own, and at most one organization's —: the one the URL names,
// the one shown by default, and what the person may reach in each.
//
// A tenant the URL names, of the person's; none when it is not theirs, which the frame answers with
// Page not found, as the API answers TENANT_NOT_FOUND.
export const tenantOf = (me: MeView, tenantId: string): MeTenantView | null =>
  me.tenants.find((tenant) => tenant.id === tenantId) ?? null;

// The kind of the tenant shown, by which a page chooses its words — an organization's, or a
// person's own (D174) —: an organization's outside every tenant (a page rendered alone, in a test),
// before who is asking is read, or for a tenant not the person's, as the pages read before the
// tenant was in the URL.
const OUTSIDE_A_TENANT: TenantKind = 'organization';

export const tenantKindOf = (me: MeView | undefined, tenantId: string | undefined): TenantKind =>
  (me === undefined || tenantId === undefined ? null : tenantOf(me, tenantId))?.kind ??
  OUTSIDE_A_TENANT;

const tenantOfKind = (me: MeView, kind: TenantKind): MeTenantView | null =>
  me.tenants.find((tenant) => tenant.kind === kind) ?? null;

// The tenant opened when the URL names none: always the organization, for a person who has
// one, else their own; none for a super admin, who has none.
export const defaultTenantOf = (me: MeView): MeTenantView | null =>
  tenantOfKind(me, 'organization') ?? tenantOfKind(me, 'personal');

// What a person reaches in a tenant, by its kind: their own work, all of it, with no team asked
// — D51's rule is an organization's —; in an organization, what their teams let them (D51).
const ACCESS_IN: Record<TenantKind, (me: MeView) => Access> = {
  personal: () => 'personal',
  organization: accessOf,
};

export const accessIn = (me: MeView, tenant: MeTenantView): Access => ACCESS_IN[tenant.kind](me);

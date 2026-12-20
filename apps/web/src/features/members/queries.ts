import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { TENANT_ROUTE_PARAM } from '@tillerly/contracts/tenants/tenants.constants';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import { SLOW_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import { getMe, listMembers, setMemberRole } from './api';
import { heldBy, opensEntry, type EntitledEntry } from './entitlements';
import { membersKeys } from '@/lib/query/keys/members';
import { isMine, isOrganizationAdmin, managesTenant } from './roles';
import { tenantKindOf } from './tenants';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

// The reads of who is asking and of the organization's people, what the viewer may do derived from
// them — their work, an organization admin, who manages the tenant, an entry of the phase 2 (D185)
// —, and a change of a member's role.
//
// Who is asking (D52): the shell and Settings read it to show what the member may do. It changes
// when an admin changes the member's role or teams, so it is read again as the people are.
export const useMe = () =>
  useQuery({ queryKey: membersKeys.me, queryFn: getMe, refetchInterval: SLOW_MS });

// The people change when an admin changes them, from this or another member's dashboard.
export const useMembers = () =>
  useQuery({ queryKey: membersKeys.members, queryFn: listMembers, refetchInterval: SLOW_MS });

// The viewer's ownership of the work on a page, as one function of an owner.
export const useIsMine = (): ((owner: OwnerView) => boolean) => {
  const me = useMe().data;
  return (owner) => isMine(me, owner);
};

// Whether the viewer is an organization admin (D50): what only they change (the organization's
// resolvers) is read only for anyone else, and while who is asking is read.
export const useIsOrganizationAdmin = (): boolean => {
  const me = useMe().data;
  return me !== undefined && isOrganizationAdmin(me);
};

// Whether the viewer manages the tenant shown: what only its manager changes — an actor's
// instances, the log's retention — is read only for anyone else, and while who is asking is read.
export const useManagesTenant = (): boolean => {
  const me = useMe().data;
  return me !== undefined && managesTenant(me);
};

export const useSetMemberRole = () => useWrite(setMemberRole, ['people']);

// The kind of the tenant the URL names, by which a page chooses its words and what it asks: a
// person's own tenant has no organization, team nor member but them (D174).
export const useTenantKind = (): TenantKind =>
  tenantKindOf(useMe().data, useParams()[TENANT_ROUTE_PARAM]);

// Whether the person holds what an entry of the phase 2 needs (D185).
export const useOpens = (entry: EntitledEntry): boolean => opensEntry(heldBy(useMe().data), entry);

import type { AccessLevel } from '../members/members.types';
import type { TenantKind } from '../tenants/tenants.types';
import type { Entitlement, EntitlementGiver, OnlineCaller } from './entitlements.types';

// An entitlement given to a user, now: what gave it.
export interface GivenEntitlement {
  userId: string;
  entitlement: Entitlement;
  givenBy: EntitlementGiver;
}

// What decides whether a route of the phase 2 answers (OnlineAccessUtils): who asks; the
// entitlements of the user who does, none before a sign-in; whether this API has a local secret — the
// instance's fact —; and whether the user is a super admin, who holds no entitlement and is never the
// phase 2's to refuse — read only of a user without `online`.
export interface OnlineFacts {
  caller: OnlineCaller;
  held: readonly Entitlement[];
  local: boolean;
  superAdmin: boolean;
}

// What tells whether the user's kind is read (OnlineAccessUtils.asksTheKind): who asks, what they hold.
export interface KindAskedFacts {
  caller: OnlineCaller;
  held: readonly Entitlement[];
}

// What makes a request one of the phase 2: its route is one (@Online()), or
// it acts in an organization — a route of its tenant (not a user's own), its member of an organization.
// No member: none read, a route reached before a sign-in or a person of no organization.
export interface PhaseTwoFacts {
  onlineRoute: boolean;
  level: AccessLevel;
  tenantKind: TenantKind | null;
}

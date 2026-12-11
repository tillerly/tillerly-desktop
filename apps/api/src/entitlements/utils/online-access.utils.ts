import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { ENTITLEMENT } from '../entitlements.constants';
import { OnlineEntitlementRequired, OnlineInstanceRequired } from '../entitlements.errors';
import type { AccessLevel } from '../../members/members.types';
import { TENANT_KIND } from '../../tenants/tenants.constants';
import type { TenantKind } from '../../tenants/tenants.types';
import type { KindAskedFacts, OnlineFacts, PhaseTwoFacts } from '../entitlements.interface';
import type { OnlineCaller } from '../entitlements.types';

// Which requests are of the phase 2, and who they answer, by who asks: a user signed in holds `online`, whatever the
// API they ask; with no user yet — a registration, a password reset, a sign-in with a password —, the
// API has no local secret: a hosted one.
@Injectable()
export class OnlineAccessUtils {
  // Whether a request acting in a tenant of this kind is of the phase 2: an organization's is, a
  // person's own is not.
  private readonly ofThePhaseTwo: Record<TenantKind, boolean> = {
    personal: false,
    organization: true,
  };

  // Whether a route of this level acts in the tenant of its member: a user's own route does not.
  private readonly actsInTheTenant: Record<AccessLevel, boolean> = {
    user: false,
    member: true,
    team: true,
  };

  private readonly rules: Record<OnlineCaller, Rule<OnlineFacts, DomainError>> = {
    // A user holds `online`, or is a super admin: the platform's, never refused the phase 2 — their own
    // password changed from the control panel included.
    user: {
      holds: ({ held, superAdmin }) => held.includes(ENTITLEMENT.online) || superAdmin,
      refusal: () => new OnlineEntitlementRequired(),
    },
    beforeSignIn: {
      holds: ({ local }) => !local,
      refusal: () => new OnlineInstanceRequired(),
    },
  };

  isOfThePhaseTwo({ onlineRoute, level, tenantKind }: PhaseTwoFacts): boolean {
    return (
      onlineRoute ||
      (this.actsInTheTenant[level] && this.ofThePhaseTwo[tenantKind ?? TENANT_KIND.personal])
    );
  }

  // Whether the guard reads the user's kind: only of a user without `online`, the one the exemption of
  // a super admin can change the answer for — a member's request in an organization sends no statement
  // more (D122).
  asksTheKind({ caller, held }: KindAskedFacts): boolean {
    return caller === 'user' && !held.includes(ENTITLEMENT.online);
  }

  refusalOf(facts: OnlineFacts): DomainError | null {
    return [this.rules[facts.caller]].find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}

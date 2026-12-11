import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { TenantNotFound } from '../../tenants/tenants.errors';
import type { TenantKind } from '../../tenants/tenants.types';
import { NotAMember, NotAnOrganization, NotInATeam } from '../members.errors';
import type { AccessFacts } from '../members.interface';
import type { AccessLevel } from '../members.types';

// Who a route of the dashboard admits (D51): the first row that does not hold is the refusal. A
// tenant in the URL the user is no member of is not found; a person of no organization reaches
// only their profile and an invitation's acceptance on the routes of before; an organization's people
// are not a personal tenant's; the work needs a team in an organization, and none in a person's own
// tenant — D51's rule is an organization's.
@Injectable()
export class MemberAccessUtils {
  private readonly needsMember: Record<AccessLevel, boolean> = {
    user: false,
    member: true,
    team: true,
  };

  private readonly needsTeam: Record<AccessLevel, boolean> = {
    user: false,
    member: false,
    team: true,
  };

  // Whether a tenant of that kind has teams the work goes through.
  private readonly hasTeams: Record<TenantKind, boolean> = {
    personal: false,
    organization: true,
  };

  // Whether a tenant of that kind has an organization's people.
  private readonly hasPeople: Record<TenantKind, boolean> = {
    personal: false,
    organization: true,
  };

  private readonly rules: readonly Rule<AccessFacts, DomainError>[] = [
    {
      holds: ({ tenantNamed, member }) => !tenantNamed || member !== null,
      refusal: () => new TenantNotFound(),
    },
    {
      holds: ({ level, member }) => !this.needsMember[level] || member !== null,
      refusal: () => new NotAMember(),
    },
    {
      holds: ({ organizationOnly, member }) =>
        !organizationOnly || member === null || this.hasPeople[member.tenantKind],
      refusal: () => new NotAnOrganization(),
    },
    {
      holds: ({ level, member }) =>
        !this.needsTeam[level] ||
        member === null ||
        !this.hasTeams[member.tenantKind] ||
        member.teams.length > 0,
      refusal: () => new NotInATeam(),
    },
  ];

  refusalOf(facts: AccessFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}

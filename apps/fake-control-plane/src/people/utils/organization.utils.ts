import { NOT_AN_ORGANIZATION } from '@tillerly/contracts/members/members.constants';
import { TENANT_KIND } from '@tillerly/contracts/tenants/tenants.constants';
import { STATUS } from '../../http/http.constants';
import { FakeRefusal } from '../../http/http.errors';
import type { AcmeWorld } from '../../world/acme-world';
import { TEAM_NOT_FOUND } from '../../teams/teams.constants';
import type { FakeMember, FakeTeam, PersonInTenant } from '../../world/world.interface';
import { MEMBER_NOT_FOUND, NOT_AN_ORGANIZATION_MESSAGE } from '../people.constants';

// What the routes of an organization's people ask first (@OrganizationOnly()): the tenant is an
// organization — a person's own is refused NOT_AN_ORGANIZATION —, and a member or a team named is one
// of it.
export class OrganizationUtils {
  constructor(private readonly world: AcmeWorld) {}

  // The person, in a tenant that is an organization.
  inOrganization(person: PersonInTenant): PersonInTenant {
    if (person.tenant.kind !== TENANT_KIND.organization) {
      throw new FakeRefusal(STATUS.forbidden, NOT_AN_ORGANIZATION, NOT_AN_ORGANIZATION_MESSAGE);
    }
    return person;
  }

  // The tenant the person acts in, refused unless it is an organization.
  tenantIdOf(person: PersonInTenant): string {
    return this.inOrganization(person).tenant.id;
  }

  // A team of the organization, by its id: another's is not found.
  team(tenantId: string, id: string): FakeTeam {
    const team = this.world.teamOf(tenantId, id);
    if (team === undefined) {
      throw new FakeRefusal(STATUS.notFound, TEAM_NOT_FOUND, `No team ${id} in this organization.`);
    }
    return team;
  }

  // A member of the tenant, by its id: another's is not found.
  member(tenantId: string, memberId: string): FakeMember {
    const member = this.world.memberById(memberId);
    if (member?.tenantId !== tenantId) {
      throw new FakeRefusal(
        STATUS.notFound,
        MEMBER_NOT_FOUND,
        `No member ${memberId} in this organization.`,
      );
    }
    return member;
  }
}

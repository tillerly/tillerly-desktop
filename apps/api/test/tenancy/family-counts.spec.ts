import { describe, expect, test } from 'vitest';
import { InvitationMapper } from '../../src/invitations/invitation.mapper';
import { MemberMapper } from '../../src/members/member.mapper';
import { OrganizationMapper } from '../../src/organizations/organization.mapper';
import { TeamMapper } from '../../src/teams/team.mapper';

// What each family answers the platform of its own rows (D114): a row in, the contract out.
describe('The families read for the platform (D114)', () => {
  test('Given an organization row, when it is mapped, then its date crosses as an ISO string', () => {
    expect(
      new OrganizationMapper().toView({
        id: 'org-acme',
        name: 'Acme',
        createdAt: new Date('2026-10-28T10:00:00.000Z'),
      }),
    ).toEqual({ id: 'org-acme', name: 'Acme', createdAt: '2026-10-28T10:00:00.000Z' });
  });

  test("Given a group of members counted by organization and role, when it is mapped, then it is that organization's count of that role", () => {
    expect(
      new MemberMapper().toRoleCount({
        tenantId: 'org-acme',
        role: 'admin',
        _count: { _all: 2 },
      }),
    ).toEqual({ organizationId: 'org-acme', role: 'admin', count: 2 });
  });

  test("Given a group of teams, and one of open invitations, counted by organization, when each is mapped, then it is that organization's count", () => {
    const group = { organizationId: 'org-acme', _count: { _all: 3 } };

    expect(new TeamMapper().toOrganizationCount(group)).toEqual({
      organizationId: 'org-acme',
      count: 3,
    });
    expect(new InvitationMapper().toOrganizationCount(group)).toEqual({
      organizationId: 'org-acme',
      count: 3,
    });
  });
});

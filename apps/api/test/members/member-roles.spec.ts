import { describe, expect, test } from 'vitest';
import type { CurrentMember } from '../../src/members/members.interface';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';

// Who may reassign a member's work (D59) and who is a team's admin: the owner, an organization
// admin and an admin of a team the owner is in may reassign it, a colleague of the owner's team and
// an admin of another team may not, and in a person's own tenant nobody is reassigned it; an admin
// of the team named is its admin, of none when none is named.
const roles = new MemberRolesUtils();

const member = (overrides: Partial<CurrentMember> = {}): CurrentMember => ({
  userId: 'user-bea',
  memberId: 'member-bea',
  tenantId: 'organization-acme',
  tenantKind: 'organization',
  organizationRole: 'member',
  teams: [{ teamId: 'team-payments', role: 'member' }],
  ...overrides,
});

describe('MemberRolesUtils.mayReassign', () => {
  test("Given a member's own work, an organization admin, or an admin of a team its owner is in, when they ask, then each may reassign it", () => {
    const ownerTeamIds = ['team-payments'];

    expect(roles.mayReassign({ viewer: member(), ownerId: 'member-bea', ownerTeamIds })).toBe(true);
    expect(
      roles.mayReassign({
        viewer: member({ organizationRole: 'admin', teams: [] }),
        ownerId: 'member-marco',
        ownerTeamIds,
      }),
    ).toBe(true);
    expect(
      roles.mayReassign({
        viewer: member({ teams: [{ teamId: 'team-payments', role: 'admin' }] }),
        ownerId: 'member-marco',
        ownerTeamIds,
      }),
    ).toBe(true);
  });

  test('Given a person’s own work in their own tenant, when they ask, then it is reassigned to nobody: their tenant has no one else', () => {
    expect(
      roles.mayReassign({
        viewer: member({ tenantKind: 'personal', teams: [] }),
        ownerId: 'member-bea',
        ownerTeamIds: [],
      }),
    ).toBe(false);
  });

  test("Given a colleague of the owner's team, or an admin of another team, when they ask, then neither may reassign it", () => {
    const ownerTeamIds = ['team-payments'];

    expect(roles.mayReassign({ viewer: member(), ownerId: 'member-marco', ownerTeamIds })).toBe(
      false,
    );
    expect(
      roles.mayReassign({
        viewer: member({ teams: [{ teamId: 'team-checkout', role: 'admin' }] }),
        ownerId: 'member-marco',
        ownerTeamIds,
      }),
    ).toBe(false);
  });
});

describe('MemberRolesUtils.isTeamAdmin (D37, D50)', () => {
  test('Given an admin of one team and a member of another, when each team is asked, then they are an admin of the first only, and of no team when none is named', () => {
    const viewer = member({
      teams: [
        { teamId: 'team-payments', role: 'admin' },
        { teamId: 'team-checkout', role: 'member' },
      ],
    });

    expect(roles.isTeamAdmin(viewer, 'team-payments')).toBe(true);
    expect(roles.isTeamAdmin(viewer, 'team-checkout')).toBe(false);
    expect(roles.isTeamAdmin(viewer, null)).toBe(false);
    expect(roles.isTeamAdmin(viewer, undefined)).toBe(false);
  });
});

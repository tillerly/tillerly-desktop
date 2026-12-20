import { describe, expect, test } from 'vitest';
import {
  deactivatedMember,
  meView,
  memberViews,
  superAdminView,
  ADA_PERSONAL_MEMBER,
  localMeView,
} from '@/mocks/fixtures/members';
import { ApiError } from '@/lib/http/client';
import { accessOf, viewerAccessOf } from './access';
import {
  demotedOf,
  isMine,
  isOrganizationAdmin,
  isViewer,
  managesMember,
  managesTeam,
  mayDeactivate,
  mayInvite,
  ROLE_CHANGE_FROM,
} from './roles';
import { teamsLineOf } from './team-line';

// The rules of the people, without a DOM: what a person reaches (D51) — of no organization, of no
// team, of a team, a super admin, or while who is asking is read or failed —; what each role does
// with the people (D50), a demotion asked first; a member's teams on one line; `isMine`; who
// changes and who deactivates a member (D74).
const organizationAdmin = meView({ role: 'admin', teams: [] });
const teamAdmin = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
});
const plainMember = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'member' }],
});

describe('What a person reaches (D51)', () => {
  test('Given a person of no organization, a member of no team and one of a team, when their access is read, then each reaches what D51 says', () => {
    expect(accessOf(meView({ member: false }))).toBe('none');
    expect(accessOf(organizationAdmin)).toBe('organization');
    expect(accessOf(plainMember)).toBe('team');
  });

  test('Given who is asking still being read, or not readable, when the shell asks, then it waits for it, or says it failed: no page could tell the viewer’s work from a colleague’s', () => {
    expect(viewerAccessOf({ status: 'pending', data: undefined, error: null })).toBe('pending');
    expect(
      viewerAccessOf({
        status: 'error',
        data: undefined,
        error: new ApiError(500, 'INTERNAL', 'x'),
      }),
    ).toBe('failed');
    expect(
      viewerAccessOf({
        status: 'error',
        data: undefined,
        error: new ApiError(401, 'NOT_SIGNED_IN', 'Sign in to use the service.'),
      }),
    ).toBe('signedOut');
    expect(viewerAccessOf({ status: 'success', data: organizationAdmin, error: null })).toBe(
      'organization',
    );
  });

  test('Given a super admin, who is never a member, when the shell asks who they are, then they are a super admin, not a person of no organization (D116)', () => {
    expect(viewerAccessOf({ status: 'success', data: superAdminView, error: null })).toBe(
      'superAdmin',
    );
    expect(accessOf(superAdminView)).toBe('none');
  });
});

describe('What each role does with the people (D50)', () => {
  test('Given an organization admin, a team admin and a plain member, when the pages ask what they may do, then the admin does everything, the team admin their team, the member nothing', () => {
    expect([organizationAdmin, teamAdmin, plainMember].map(isOrganizationAdmin)).toEqual([
      true,
      false,
      false,
    ]);
    expect(managesTeam(teamAdmin, 'team-dev')).toBe(true);
    expect(managesTeam(teamAdmin, 'team-lending')).toBe(false);
    expect(managesTeam(organizationAdmin, 'team-lending')).toBe(true);
    expect(managesTeam(plainMember, 'team-dev')).toBe(false);
    expect([organizationAdmin, teamAdmin, plainMember].map(mayInvite)).toEqual([true, true, false]);
  });

  test('Given a change of role, when it is chosen, then a demotion asks first and a promotion happens at once; the viewer is told it is them', () => {
    expect(ROLE_CHANGE_FROM.admin).toBe('confirm');
    expect(ROLE_CHANGE_FROM.member).toBe('apply');
    expect(isViewer(organizationAdmin, 'member-ada')).toBe(true);
    expect(demotedOf(organizationAdmin, 'member-ada')).toBe('self');
    expect(demotedOf(organizationAdmin, 'member-bea')).toBe('other');
  });
});

describe('A member as their row says it', () => {
  test('Given members with teams and one with none, when their teams are read, then the names are listed, and none is none', () => {
    expect(memberViews.map(teamsLineOf)).toEqual(['Development', 'Development', null]);
  });
});

describe('isMine', () => {
  test('Given who asks, when a piece of work is read, then it is theirs only when they own it, and nothing is while who asks is read', () => {
    expect(isMine(meView(), { id: 'member-ada', name: 'Ada' })).toBe(true);
    expect(isMine(meView(), { id: 'member-bea', name: 'Bea' })).toBe(false);
    expect(isMine(undefined, { id: 'member-ada', name: 'Ada' })).toBe(false);
  });

  test('Given a person in their own tenant — of no organization, or on their machine —, when a piece of work of their member there is read, then it is theirs (D69)', () => {
    const own = { id: ADA_PERSONAL_MEMBER, name: 'Ada' };

    expect(isMine(meView(), own)).toBe(true);
    expect(isMine(meView({ member: false }), own)).toBe(true);
    expect(isMine(localMeView, own)).toBe(true);
  });
});

describe('Who changes a member, and who deactivates one (D74)', () => {
  test('Given an organization admin, when they look at another member, themselves and one deactivated, then they deactivate only the other; nothing changes the deactivated', () => {
    const admin = meView({ role: 'admin', teams: [] });
    const bea = memberViews[1] ?? deactivatedMember;

    expect(mayDeactivate(admin, bea)).toBe(true);
    expect(mayDeactivate(admin, { id: 'member-ada', deactivated: false })).toBe(false);
    expect(mayDeactivate(admin, deactivatedMember)).toBe(false);
    expect(managesMember(admin, deactivatedMember)).toBe(false);
  });

  test('Given a plain member, when they look at another member, then they change and deactivate nothing', () => {
    const member = meView({ role: 'member', teams: [] });

    expect(managesMember(member, memberViews[1] ?? deactivatedMember)).toBe(false);
    expect(mayDeactivate(member, memberViews[1] ?? deactivatedMember)).toBe(false);
  });
});

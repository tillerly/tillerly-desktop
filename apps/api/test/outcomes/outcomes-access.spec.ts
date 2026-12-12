import { describe, expect, test } from 'vitest';
import type { CurrentMember } from '../../src/members/members.interface';
import { MemberNotFound } from '../../src/members/members.errors';
import { MemberRolesUtils } from '../../src/members/utils/member-roles.utils';
import { OutcomesNotAllowed } from '../../src/outcomes/outcomes.errors';
import type { OutcomeAccessFacts } from '../../src/outcomes/outcomes.interface';
import type { OutcomeScopeKind } from '../../src/outcomes/outcomes.types';
import { OutcomesAccessUtils } from '../../src/outcomes/utils/outcomes-access.utils';
import { TeamNotFound } from '../../src/teams/teams.errors';
import type { TeamStayRecord } from '../../src/teams/teams.interface';
import type { MemberView } from '../../src/members/members.types';
import type { TeamView } from '../../src/teams/teams.types';

// OutcomesAccessUtils, who reads whose Outcomes and whose stays count (D149): a member's own whole
// history; a member by a team's admin on their days in the team; a team's stays and rows; the
// organization's; each refusal, a team or a member of no organization's not found first.

const access = new OutcomesAccessUtils(new MemberRolesUtils());

const JOINED = new Date('2026-01-01T00:00:00Z');
const LEFT = new Date('2026-06-01T00:00:00Z');

const CORE: TeamView = { id: 'team-core', name: 'Core', members: [] };
const RISK: TeamView = { id: 'team-risk', name: 'Risk', members: [] };

const stay = (team: TeamView, memberId: string, leftAt: Date | null): TeamStayRecord => ({
  teamId: team.id,
  teamName: team.name,
  memberId,
  memberName: memberId,
  joinedAt: JOINED,
  leftAt,
});

// Ada stays in Core; Lin left Core in June and stays in Risk.
const STAYS: TeamStayRecord[] = [
  stay(CORE, 'm-ada', null),
  stay(CORE, 'm-lin', LEFT),
  stay(RISK, 'm-lin', null),
];

const memberView = (id: string): MemberView => ({
  id,
  name: id,
  email: `${id}@acme.test`,
  role: 'member',
  deactivated: false,
  teams: [],
});

const MEMBERS = ['m-ada', 'm-lin', 'm-gone'].map(memberView);

// The viewer: an admin of the organization or not, and of which teams.
const viewer = (organizationAdmin: boolean, adminOf: TeamView[]): CurrentMember => ({
  userId: 'u',
  memberId: 'm-ada',
  tenantId: 'organization-acme',
  tenantKind: 'organization',
  organizationRole: organizationAdmin ? 'admin' : 'member',
  teams: adminOf.map((team) => ({ teamId: team.id, role: 'admin' as const })),
});

const factsOf = (
  who: CurrentMember,
  kind: OutcomeScopeKind,
  id: string | null,
): OutcomeAccessFacts => ({
  viewer: who,
  kind,
  id,
  teams: [CORE, RISK],
  stays: STAYS,
  members: MEMBERS,
});

describe('Who reads which Outcomes, and whose stays count', () => {
  test('Given a member, when they read their own, then their whole history counts, with no rows', () => {
    const facts = factsOf(viewer(false, []), 'member', null);

    expect(access.refusalOf(facts)).toBeNull();
    expect(access.scopeOf(facts)).toEqual({
      subject: { kind: 'member', id: 'm-ada', name: 'm-ada' },
      stays: [{ group: 'total', memberId: 'm-ada', from: null, to: null }],
      rows: [],
    });
  });

  test("Given a team's admin, when they read a member of their team, then the member counts on their days in it only", () => {
    const facts = factsOf(viewer(false, [CORE]), 'member', 'm-lin');

    expect(access.refusalOf(facts)).toBeNull();
    expect(access.scopeOf(facts).stays).toEqual([
      { group: 'total', memberId: 'm-lin', from: JOINED, to: LEFT },
    ]);
  });

  test('Given a team, when its admin reads it, then its members count on their days in it, the team and each a group, a row per member who was ever in it', () => {
    const facts = factsOf(viewer(false, [CORE]), 'team', CORE.id);

    expect(access.refusalOf(facts)).toBeNull();
    expect(access.scopeOf(facts)).toEqual({
      subject: { kind: 'team', id: CORE.id, name: 'Core' },
      stays: [
        { group: 'total', memberId: 'm-ada', from: JOINED, to: null },
        { group: 'total', memberId: 'm-lin', from: JOINED, to: LEFT },
        { group: 'm-ada', memberId: 'm-ada', from: JOINED, to: null },
        { group: 'm-lin', memberId: 'm-lin', from: JOINED, to: LEFT },
      ],
      rows: [
        { kind: 'member', id: 'm-ada', name: 'm-ada' },
        { kind: 'member', id: 'm-lin', name: 'm-lin' },
      ],
    });
  });

  test('Given the organization, when its admin reads it, then every member counts always, and each team on its stays, a row per team', () => {
    const scope = access.scopeOf(factsOf(viewer(true, []), 'organization', null));

    expect(scope.stays.filter((each) => each.group === 'total')).toEqual(
      MEMBERS.map((member) => ({ group: 'total', memberId: member.id, from: null, to: null })),
    );
    expect(scope.stays.filter((each) => each.group === RISK.id)).toEqual([
      { group: RISK.id, memberId: 'm-lin', from: JOINED, to: null },
    ]);
    expect(scope.rows.map((row) => row.id)).toEqual([CORE.id, RISK.id]);
  });

  test('Given what a viewer may not read, when they ask, then it is refused; a team or a member of no organization’s is not found first', () => {
    const member = viewer(false, []);
    const coreAdmin = viewer(false, [CORE]);

    expect(access.refusalOf(factsOf(member, 'organization', null))).toBeInstanceOf(
      OutcomesNotAllowed,
    );
    expect(access.refusalOf(factsOf(coreAdmin, 'organization', null))).toBeInstanceOf(
      OutcomesNotAllowed,
    );
    expect(access.refusalOf(factsOf(coreAdmin, 'team', RISK.id))).toBeInstanceOf(
      OutcomesNotAllowed,
    );
    expect(access.refusalOf(factsOf(member, 'member', 'm-lin'))).toBeInstanceOf(OutcomesNotAllowed);
    // A member never in a team the viewer administers.
    expect(access.refusalOf(factsOf(coreAdmin, 'member', 'm-gone'))).toBeInstanceOf(
      OutcomesNotAllowed,
    );
    expect(access.refusalOf(factsOf(viewer(true, []), 'team', 'team-other'))).toBeInstanceOf(
      TeamNotFound,
    );
    expect(access.refusalOf(factsOf(viewer(true, []), 'member', 'm-other'))).toBeInstanceOf(
      MemberNotFound,
    );
  });
});

import { describe, expect, test } from 'vitest';
import { activityViews, memberActivity } from '@/mocks/fixtures/member-activity';
import { deactivatedMember, meView, memberViews } from '@/mocks/fixtures/members';
import { developmentTeam, lendingTeam } from '@/mocks/fixtures/teams';
import { deactivationStateOf, liveWorkGroupsOf } from './deactivation';
import { memberFactsOf } from './member-facts';
import { chosenMemberOf, membersStillThereOf, teamsToJoinOf } from './member-detail';
import { activityOf, roleWordOf, runnerStateOf } from './member-rows';
import { teamMemberPath } from '@/lib/pages/paths/teams';
import { teamsSummaryOf } from './summary';
import { teamActionsOf } from './team-actions';
import { filteredParamsOf, filterTeamOf, membersShownOf, teamFilterOptionsOf } from './team-filter';
import { membersOutsideOf } from './team-members';
import type { MemberView } from '@tillerly/contracts/members/members.types';

// The rules of Settings › Teams, without a DOM: the team of the URL, the members it shows and the
// URL an option writes; the role a row says, a member's Runner and facts; the member chosen; the
// teams a member may be put in and the members a team lacks (never one deactivated); the header's
// line; the actions of the team shown by role; the kinds of live work that keep a member, and the
// dialog's state.
const [ada, bea, cleo] = memberViews as [MemberView, MemberView, MemberView];

const plainMember = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'member' }],
});

const teamAdmin = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
});

describe('The filter by team', () => {
  test('Given the URL, when the team is read, then a team the organization has is it, anything else every member', () => {
    const teams = [developmentTeam, lendingTeam];
    expect(filterTeamOf('team-dev', teams)).toBe(developmentTeam);
    expect(filterTeamOf('team-zed', teams)).toBeNull();
    expect(filterTeamOf(null, teams)).toBeNull();
    expect(filterTeamOf('team-dev', undefined)).toBeNull();
  });

  test("Given a team or none, when the members shown are asked, then they are the team's or everyone, each option counting them", () => {
    expect(membersShownOf(memberViews, developmentTeam).map((m) => m.id)).toEqual([
      'member-ada',
      'member-bea',
    ]);
    expect(membersShownOf(memberViews, null)).toHaveLength(3);
    expect(
      teamFilterOptionsOf([developmentTeam, lendingTeam], memberViews).map((o) => o.label),
    ).toEqual(['All 3', 'Development 2', 'Lending 0']);
  });

  test('Given an option chosen, when the URL is written, then a team is named, everyone is no team, the one pressed again changes nothing, and the rest of the URL stays', () => {
    const current = new URLSearchParams('team=team-dev&x=1');
    expect(filteredParamsOf(current, 'team-lending').toString()).toBe('x=1&team=team-lending');
    expect(filteredParamsOf(current, 'all').toString()).toBe('x=1');
    expect(filteredParamsOf(current, '').toString()).toBe('team=team-dev&x=1');
    expect(teamMemberPath('member-bea', 'team-dev')).toBe(
      '/settings/teams/members/member-bea?team=team-dev',
    );
    expect(teamMemberPath('member-bea', null)).toBe('/settings/teams/members/member-bea');
  });
});

describe("A member's row and detail", () => {
  test('Given members, when the role their row says is asked, then the organization admin first, then the admin of the team shown or of any, else a member', () => {
    expect(roleWordOf(ada, null)).toBe('organizationAdmin');
    const teamLead: MemberView = {
      id: 'member-tia',
      name: 'Tia',
      email: 'tia@acme.com',
      role: 'member',
      deactivated: false,
      teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
    };
    expect(roleWordOf(teamLead, null)).toBe('teamAdmin');
    expect(roleWordOf(teamLead, developmentTeam)).toBe('teamAdmin');
    expect(roleWordOf(teamLead, lendingTeam)).toBe('member');
    expect(roleWordOf(bea, null)).toBe('member');
  });

  test("Given the activity, when a member's Runner and facts are asked, then they follow it, and a member it does not hold has none", () => {
    expect(activityViews.map(runnerStateOf)).toEqual(['online', 'offline', 'notPaired']);
    expect(activityOf(activityViews, 'member-zed')).toBeNull();
    expect(activityOf(undefined, 'member-ada')).toBeNull();
    const facts = memberFactsOf(
      memberActivity('member-bea', { name: 'laptop', online: false, lastSeenAt: null }, 2, 1, 3.5),
    );
    expect(facts.map((fact) => [fact.label, fact.value])).toEqual([
      ['Machine', 'laptop · offline'],
      ['Enabled projects', '2'],
      ['Active tickets', '1'],
      ['Cost, last 7 days', '$3.50'],
      ['Last active', 'Never'],
    ]);
    expect(memberFactsOf(memberActivity('member-cleo', null))[0]?.value).toBe('Not paired yet');
    expect(memberFactsOf(activityViews[0] ?? memberActivity('none', null))[4]?.value).toBe('Now');
  });

  test('Given the URL, when the member chosen is asked, then it is the one named among every member, else the first shown', () => {
    expect(chosenMemberOf('member-cleo', memberViews, [ada, bea])).toBe(cleo);
    expect(chosenMemberOf(null, memberViews, [bea])).toBe(bea);
    expect(chosenMemberOf(null, memberViews, [])).toBeNull();
    expect(chosenMemberOf('member-zed', memberViews, memberViews)).toBeNull();
  });

  test('Given a viewer, when the teams a member may be put in are asked, then they are those the viewer manages that the member is not in; none for one deactivated', () => {
    const teams = [developmentTeam, lendingTeam];
    expect(teamsToJoinOf(meView(), cleo, teams).map((team) => team.id)).toEqual([
      'team-dev',
      'team-lending',
    ]);
    expect(teamsToJoinOf(meView(), bea, teams).map((team) => team.id)).toEqual(['team-lending']);
    expect(teamsToJoinOf(teamAdmin, cleo, teams).map((team) => team.id)).toEqual(['team-dev']);
    expect(teamsToJoinOf(plainMember, cleo, teams)).toEqual([]);
    expect(teamsToJoinOf(meView(), deactivatedMember, teams)).toEqual([]);
  });

  test("Given the organization, when the header's line is asked, then it counts the members still there and the teams once read", () => {
    const members = memberViews.concat(deactivatedMember);
    expect(membersStillThereOf(members)).toBe(3);
    expect(teamsSummaryOf('Acme', members, [developmentTeam])).toBe('Acme · 3 members · 1 team');
    expect(teamsSummaryOf('Acme', members, undefined)).toBe('Acme · 3 members');
  });

  test('Given each role, when the team shown offers its actions, then an organization admin renames and adds, its admin adds, a member nothing', () => {
    expect(teamActionsOf(meView({ role: 'admin', teams: [] }), 'team-dev')).toEqual([
      'rename',
      'addMember',
    ]);
    expect(teamActionsOf(teamAdmin, 'team-dev')).toEqual(['addMember']);
    expect(teamActionsOf(teamAdmin, 'team-lending')).toEqual([]);
    expect(teamActionsOf(plainMember, 'team-dev')).toEqual([]);
  });
});

describe('The members a team can add', () => {
  test('Given a team, when the members to add are asked, then they are those not in it', () => {
    expect(membersOutsideOf(developmentTeam, memberViews).map((member) => member.name)).toEqual([
      'Cleo',
    ]);
  });
});

describe('Deactivating a member (D74)', () => {
  test('Given a member deactivated, when the members a team can add are asked, then they are not among them', () => {
    expect(
      membersOutsideOf(developmentTeam, memberViews.concat(deactivatedMember)).map((m) => m.id),
    ).not.toContain(deactivatedMember.id);
  });

  test('Given live work of some kinds, when its groups are asked, then only those with some are there, in order, the counted kinds with no links', () => {
    const groups = liveWorkGroupsOf({
      builderTickets: [],
      plans: [{ id: 'plan-refunds', title: 'Refunds' }],
      sessions: [{ id: 'run-9', name: 'Resolver 2', ticketKey: null }],
      openTickets: 0,
      openHumanActions: 3,
    });

    expect(groups.map(({ kind, count }) => [kind, count])).toEqual([
      ['plans', 1],
      ['sessions', 1],
      ['openHumanActions', 3],
    ]);
    expect(groups[1]?.links).toEqual([{ id: 'run-9', label: 'Resolver 2', to: '/runs/run-9' }]);
    expect(groups[2]?.links).toEqual([]);
  });

  test("Given the API's answer, when the dialog's state is asked, then it follows blocked", () => {
    expect(deactivationStateOf({ blocked: true })).toBe('blocked');
    expect(deactivationStateOf({ blocked: false })).toBe('clear');
  });
});

import type { DeactivationView } from '@tillerly/contracts/deactivation/deactivation.types';
import type { MemberActivityView } from '@tillerly/contracts/member-activity/member-activity.types';
import type { MeView, MemberTeamView, MemberView } from '@tillerly/contracts/members/members.types';
import type { AcmeWorld } from '../world/acme-world';
import type { FakeMember, FakeTenant, FakeUser } from '../world/world.interface';
import {
  DEFAULT_ORGANIZATION_ROLE,
  LIVE_WORK,
  MEMBER_ACTIVITY,
  NO_ACTIVITY,
  NO_LIVE_WORK,
} from './people.constants';
import type { PeopleState } from './people.interface';

// The views of who is asking and of an organization's members, built from the world's people, every
// field written.
export class PeopleBuilders {
  constructor(private readonly world: AcmeWorld) {}

  // GET /api/me: the person, their member of their organization and its teams, and every tenant of
  // theirs, their own first, and what they may use (D185). Never a super admin: the fake has no
  // control panel.
  meOf(user: FakeUser): MeView {
    const tenants = this.world.tenantsOf(user.id);
    const organization = this.world.organizationOf(user.id);
    return {
      user: { id: user.id, name: user.name, email: user.email },
      superAdmin: false,
      member: organization === undefined ? null : this.meMemberOf(user, organization),
      tenants: tenants.map((tenant) => ({
        id: tenant.id,
        kind: tenant.kind,
        name: tenant.name,
        role: this.world.memberOf(user.id, tenant.id)?.role ?? null,
      })),
      // The fake is the hosted control plane: every person of its world is online (D185).
      entitlements: ['online'],
    };
  }

  // GET /api/tenants/:tenantId/members: every member of the organization, with their teams.
  membersOf(tenantId: string, state: PeopleState): MemberView[] {
    return this.world.membersOf(tenantId).map((member) => this.memberOf(member, state));
  }

  memberOf(member: FakeMember, state: PeopleState): MemberView {
    const user = this.world.userOfMember(member.id);
    return {
      id: member.id,
      name: user?.name ?? '',
      email: user?.email ?? '',
      role: member.role ?? DEFAULT_ORGANIZATION_ROLE,
      deactivated: state.deactivated.has(member.id),
      teams: this.teamsOf(member),
    };
  }

  // GET /api/tenants/:tenantId/members/activity: what each member is doing; no Runner of the
  // example is paired here — a Runner's presence is the Runner's wire, read on Settings › Runner.
  activityOf(tenantId: string): MemberActivityView[] {
    return this.world.membersOf(tenantId).map((member) => {
      const figures = MEMBER_ACTIVITY.get(member.id) ?? NO_ACTIVITY;
      return {
        memberId: member.id,
        runner: null,
        enabledProjects: figures.enabledProjects,
        activeBuilderTickets: figures.activeBuilderTickets,
        costLast7DaysUsd: figures.costLast7DaysUsd,
      };
    });
  }

  // GET /api/tenants/:tenantId/members/:id/deactivation: the member, what keeps them, and whether
  // it does.
  deactivationOf(member: FakeMember): DeactivationView {
    const liveWork = LIVE_WORK.get(member.id) ?? NO_LIVE_WORK;
    return {
      member: { id: member.id, name: this.world.nameOf(member.userId) },
      liveWork,
      blocked:
        liveWork.builderTickets.length +
          liveWork.plans.length +
          liveWork.sessions.length +
          liveWork.openTickets +
          liveWork.openHumanActions >
        0,
    };
  }

  private meMemberOf(user: FakeUser, organization: FakeTenant): MeView['member'] {
    const member = this.world.memberOf(user.id, organization.id);
    return member === undefined
      ? null
      : {
          id: member.id,
          organization: {
            id: organization.id,
            name: organization.name ?? '',
            role: member.role ?? DEFAULT_ORGANIZATION_ROLE,
          },
          teams: this.teamsOf(member),
        };
  }

  private teamsOf(member: FakeMember): MemberTeamView[] {
    return this.world
      .teamsOf(member.tenantId)
      .flatMap((team) =>
        team.members
          .filter((seat) => seat.memberId === member.id)
          .map((seat) => ({ id: team.id, name: team.name, role: seat.role })),
      );
  }
}

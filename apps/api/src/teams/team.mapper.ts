import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type {
  MemberTeamRow,
  TeamCountRow,
  TeamStayRow,
  TeamViewRow,
} from './prisma/prisma-team.types';
import type { OrganizationCount } from '../organizations/organizations.interface';
import type { TeamInput, TeamMembershipInput, TeamStayRecord } from './teams.interface';
import { IN_THE_TEAM } from './prisma/prisma-team.queries';
import type { MemberTeamView } from '../members/members.types';
import type { TeamView } from './teams.types';

// The teams between their rows and their views: a team with its members of today, the members'
// teams by name, every stay open or closed (D151), the counts by organization, and what is written.
export const teamViewSelect = {
  id: true,
  name: true,
  // Its members of today (D151).
  members: {
    where: IN_THE_TEAM,
    select: {
      memberId: true,
      role: true,
      member: { select: { user: { select: { name: true, email: true } } } },
    },
    orderBy: [{ member: { user: { name: 'asc' } } }, { joinedAt: 'asc' }],
  },
} satisfies Prisma.TeamSelect;

// The teams of members, for the members' views (TeamMemberships): by the team's name.
export const memberTeamSelect = {
  memberId: true,
  role: true,
  team: { select: { id: true, name: true } },
} satisfies Prisma.TeamMemberSelect;

// Every stay of the organization's teams, open or closed (D151): its team and member by name.
export const teamStaySelect = {
  memberId: true,
  joinedAt: true,
  leftAt: true,
  team: { select: { id: true, name: true } },
  member: { select: { user: { select: { name: true } } } },
} satisfies Prisma.TeamMemberSelect;

@Injectable()
export class TeamMapper {
  toOrganizationCount({ organizationId, _count }: TeamCountRow): OrganizationCount {
    return { organizationId, count: _count._all };
  }

  toCreateData({ id, organizationId, name }: TeamInput): Prisma.TeamUncheckedCreateInput {
    return { id, organizationId, name };
  }

  toMembershipData({
    teamId,
    memberId,
    role,
  }: TeamMembershipInput): Prisma.TeamMemberUncheckedCreateInput {
    return { teamId, memberId, role };
  }

  toMemberTeam(row: MemberTeamRow): MemberTeamView {
    return { id: row.team.id, name: row.team.name, role: row.role };
  }

  toStay(row: TeamStayRow): TeamStayRecord {
    return {
      teamId: row.team.id,
      teamName: row.team.name,
      memberId: row.memberId,
      memberName: row.member.user.name,
      joinedAt: row.joinedAt,
      leftAt: row.leftAt,
    };
  }

  toView(row: TeamViewRow): TeamView {
    return {
      id: row.id,
      name: row.name,
      members: row.members.map((membership) => ({
        memberId: membership.memberId,
        name: membership.member.user.name,
        email: membership.member.user.email,
        role: membership.role,
      })),
    };
  }
}

import type { Prisma } from '../../generated/prisma/client';
import type { memberTeamSelect, teamStaySelect, teamViewSelect } from '../team.mapper';

export type TeamViewRow = Prisma.TeamGetPayload<{ select: typeof teamViewSelect }>;

export type MemberTeamRow = Prisma.TeamMemberGetPayload<{ select: typeof memberTeamSelect }>;

// One group of the teams counted by organization.
export type TeamCountRow = Pick<Prisma.TeamGroupByOutputType, 'organizationId'> & {
  _count: { _all: number };
};

export type TeamStayRow = Prisma.TeamMemberGetPayload<{ select: typeof teamStaySelect }>;

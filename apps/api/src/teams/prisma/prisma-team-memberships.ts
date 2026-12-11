import { Injectable } from '@nestjs/common';
import { TeamMemberships } from '../../members/team-memberships.port';
import type { MemberTeamsOf, MemberTeamView } from '../../members/members.types';
import { PrismaService } from '../../prisma/prisma.service';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { memberTeamSelect, TeamMapper } from '../team.mapper';
import { IN_THE_TEAM } from './prisma-team.queries';

// The members' port on the teams' table: Teams reads its own rows for them (TeamMembershipsModule).
@Injectable()
export class PrismaTeamMemberships extends TeamMemberships {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: TeamMapper,
  ) {
    super();
  }

  async ofMembers({ tenantId }: TenantRef, memberIds: readonly string[]): Promise<MemberTeamsOf> {
    const rows = await this.prisma.teamMember.findMany({
      where: {
        AND: [
          { memberId: { in: Array.from(memberIds) }, team: { organizationId: tenantId } },
          IN_THE_TEAM,
        ],
      },
      select: memberTeamSelect,
      orderBy: { team: { name: 'asc' } },
    });
    const teams = new Map<string, MemberTeamView[]>(memberIds.map((id) => [id, []]));
    rows.forEach((row) => teams.get(row.memberId)?.push(this.mapper.toMemberTeam(row)));
    return teams;
  }

  async isInATeam({ tenantId, memberId }: OwnerRef): Promise<boolean> {
    return (
      (await this.prisma.teamMember.count({
        where: { AND: [{ memberId, team: { organizationId: tenantId } }, IN_THE_TEAM] },
      })) > 0
    );
  }
}

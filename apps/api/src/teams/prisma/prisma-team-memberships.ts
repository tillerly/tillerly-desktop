import { Injectable } from '@nestjs/common';
import { TeamMemberships } from '../../members/team-memberships.port';
import type { MemberTeamsOf, MemberTeamView } from '../../members/members.types';
import { PrismaService } from '../../prisma/prisma.service';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import { memberTeamSelect, TeamMapper } from '../team.mapper';
import { TENANT_KIND } from '../../tenants/tenants.constants';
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

  // The member's tenant is their own, or the organization holds a team they are in: one statement.
  async teamRuleHolds({ tenantId, memberId }: OwnerRef): Promise<boolean> {
    return (
      (await this.prisma.tenant.count({
        where: {
          id: tenantId,
          OR: [
            { kind: TENANT_KIND.personal },
            {
              organization: {
                teams: { some: { members: { some: { AND: [{ memberId }, IN_THE_TEAM] } } } },
              },
            },
          ],
        },
      })) > 0
    );
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { TeamMapper, teamStaySelect, teamViewSelect } from '../team.mapper';
import { TeamRepository } from '../team.repository';
import { IN_THE_TEAM, ONE_OPEN_PER_MEMBER } from './prisma-team.queries';
import type { TeamInput, TeamMembershipInput, TeamStayRecord } from '../teams.interface';
import type { OwnerRef, TenantRef } from '../../tenancy/tenancy.interface';
import type { OrganizationCount } from '../../organizations/organizations.interface';
import type { TeamView } from '../teams.types';

// The teams in PostgreSQL (D50, D151), each read in its organization: made, renamed, listed with
// their members of today, counted by organization; a member's stays — an open row put in, its role
// set, closed when they are taken out, never deleted —, and every stay of the organization's teams.
@Injectable()
export class PrismaTeamRepository extends TeamRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: TeamMapper,
    private readonly transactions: PrismaTransactions,
    private readonly errors: PrismaErrorsUtils,
  ) {
    super();
  }

  async ensure(team: TeamInput): Promise<void> {
    await this.prisma.team.upsert({
      where: { id: team.id },
      create: this.mapper.toCreateData(team),
      update: {},
    });
  }

  async isOfOrganization({ tenantId }: TenantRef, teamId: string): Promise<boolean> {
    return (await this.prisma.team.count({ where: { id: teamId, organizationId: tenantId } })) > 0;
  }

  // A member already in the team keeps their row and its role: the open row's index refuses a
  // second one, inside a part of the transaction open in the call, which goes on.
  async ensureMember(membership: TeamMembershipInput): Promise<void> {
    await this.openMembership(membership).catch((error: unknown) =>
      this.errors.isUniqueViolationOf(error, ONE_OPEN_PER_MEMBER) ? null : Promise.reject(error),
    );
  }

  async countByOrganization(): Promise<OrganizationCount[]> {
    const rows = await this.prisma.team.groupBy({
      by: ['organizationId'],
      _count: { _all: true },
    });
    return rows.map((row) => this.mapper.toOrganizationCount(row));
  }

  async staysOf({ tenantId }: TenantRef): Promise<TeamStayRecord[]> {
    const rows = await this.prisma.teamMember.findMany({
      where: { team: { organizationId: tenantId } },
      select: teamStaySelect,
      orderBy: { joinedAt: 'asc' },
    });
    return rows.map((row) => this.mapper.toStay(row));
  }

  async list({ tenantId }: TenantRef): Promise<TeamView[]> {
    const rows = await this.prisma.team.findMany({
      where: { organizationId: tenantId },
      select: teamViewSelect,
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => this.mapper.toView(row));
  }

  async findView({ tenantId }: TenantRef, teamId: string): Promise<TeamView | null> {
    const row = await this.prisma.team.findFirst({
      where: { id: teamId, organizationId: tenantId },
      select: teamViewSelect,
    });
    return row && this.mapper.toView(row);
  }

  // In the transaction open, behind a savepoint: an organization's first team is written with it.
  async create({ tenantId }: TenantRef, name: string): Promise<TeamView | null> {
    return this.transactions
      .run(() =>
        this.transactions
          .client()
          .team.create({ data: { organizationId: tenantId, name }, select: teamViewSelect }),
      )
      .then((row) => this.mapper.toView(row))
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  async rename({ tenantId }: TenantRef, teamId: string, name: string): Promise<number | null> {
    return this.prisma.team
      .updateMany({ where: { id: teamId, organizationId: tenantId }, data: { name } })
      .then((result) => result.count)
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? null : Promise.reject(error),
      );
  }

  // A member put in a team gets an open row; one already in it — the open row's index refusing the
  // second — gets the role on that row. A team of another organization matches nothing to update, and
  // its row cannot be created: the team and the member are of one organization
  // (team_members_same_organization).
  async setMember({ tenantId }: TenantRef, membership: TeamMembershipInput): Promise<void> {
    const { teamId, memberId, role } = membership;
    await this.openMembership(membership).catch((error: unknown) =>
      this.errors.isUniqueViolationOf(error, ONE_OPEN_PER_MEMBER)
        ? this.transactions.client().teamMember.updateMany({
            where: { AND: [{ teamId, memberId, team: { organizationId: tenantId } }, IN_THE_TEAM] },
            data: { role },
          })
        : Promise.reject(error),
    );
  }

  // The open row is closed, never deleted: the team's history keeps it (D151).
  async removeMember(
    { tenantId }: TenantRef,
    teamId: string,
    memberId: string,
    at: Date,
  ): Promise<number> {
    const result = await this.prisma.teamMember.updateMany({
      where: { AND: [{ teamId, memberId, team: { organizationId: tenantId } }, IN_THE_TEAM] },
      data: { leftAt: at },
    });
    return result.count;
  }

  async removeFromAll({ tenantId, memberId }: OwnerRef, at: Date): Promise<void> {
    await this.transactions.client().teamMember.updateMany({
      where: { AND: [{ memberId, team: { organizationId: tenantId } }, IN_THE_TEAM] },
      data: { leftAt: at },
    });
  }

  // A new open row, in a part of the transaction open in the call: refused, it undoes only itself.
  private async openMembership(membership: TeamMembershipInput): Promise<void> {
    await this.transactions.run(() =>
      this.transactions.client().teamMember.create({
        data: this.mapper.toMembershipData(membership),
        select: { id: true },
      }),
    );
  }
}

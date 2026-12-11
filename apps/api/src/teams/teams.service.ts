import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../common/assert';
import type { CurrentMember } from '../members/members.interface';
import { MembersService } from '../members/members.service';
import { NotInTheTeam, TeamNameTaken, TeamNotFound } from './teams.errors';
import type { TeamInput, TeamMembershipInput, TeamStayRecord } from './teams.interface';
import type { TeamBody, TeamMemberBody, TeamView } from './teams.types';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import type { OrganizationCount } from '../organizations/organizations.interface';
import { TeamRepository } from './team.repository';
import { TeamRulesUtils } from './utils/team-rules.utils';

// The teams' use cases (D50): every member sees the organization's teams; an organization admin
// makes and renames them; an organization admin or the team's admin puts members in it, sets their
// role in it and takes them out. Inviting into one is the invitations' (InvitationsService).
@Injectable()
export class TeamsService {
  constructor(
    private readonly teams: TeamRepository,
    private readonly members: MembersService,
    private readonly rules: TeamRulesUtils,
  ) {}

  async ensure(team: TeamInput): Promise<void> {
    await this.teams.ensure(team);
  }

  // Every stay of the organization's teams, open or closed (Outcomes, D151).
  async staysOf(tenant: TenantRef): Promise<TeamStayRecord[]> {
    return this.teams.staysOf(tenant);
  }

  async isOfOrganization(tenant: TenantRef, teamId: string): Promise<boolean> {
    return this.teams.isOfOrganization(tenant, teamId);
  }

  async ensureMember(membership: TeamMembershipInput): Promise<void> {
    await this.teams.ensureMember(membership);
  }

  // The organization's teams, for one of its members or for the platform's registry (D114).
  async list(tenant: TenantRef): Promise<TeamView[]> {
    return this.teams.list(tenant);
  }

  async countByOrganization(): Promise<OrganizationCount[]> {
    return this.teams.countByOrganization();
  }

  // A team of the tenant's organization: an organization admin's, or an organization's first, in the
  // transaction of its registration.
  async create(tenant: TenantRef, { name }: TeamBody): Promise<TeamView> {
    return assertFound(await this.teams.create(tenant, name), () => new TeamNameTaken(name));
  }

  async rename(admin: CurrentMember, teamId: string, { name }: TeamBody): Promise<TeamView> {
    const written = assertFound(
      await this.teams.rename(admin, teamId, name),
      () => new TeamNameTaken(name),
    );
    assertAffected(written, () => new TeamNotFound(teamId));
    return this.viewOf(admin, teamId);
  }

  async setMember(
    manager: CurrentMember,
    teamId: string,
    memberId: string,
    { role }: TeamMemberBody,
  ): Promise<TeamView> {
    await this.assertManages(manager, teamId, memberId);
    await this.teams.setMember(manager, { teamId, memberId, role });
    return this.viewOf(manager, teamId);
  }

  // A member deactivated leaves every team at `at`, in the transaction open in the call.
  async removeFromAll(owner: OwnerRef, at: Date): Promise<void> {
    await this.teams.removeFromAll(owner, at);
  }

  async removeMember(manager: CurrentMember, teamId: string, memberId: string): Promise<TeamView> {
    await this.assertManages(manager, teamId, memberId);
    assertAffected(
      await this.teams.removeMember(manager, teamId, memberId, new Date()),
      () => new NotInTheTeam(memberId),
    );
    return this.viewOf(manager, teamId);
  }

  private async assertManages(
    manager: CurrentMember,
    teamId: string,
    memberId: string,
  ): Promise<void> {
    assertNoRefusal(
      this.rules.manageRefusal({
        manager,
        teamId,
        teamFound: await this.teams.isOfOrganization(manager, teamId),
        memberId,
        memberFound: await this.members.isOfOrganization(manager, memberId),
      }),
    );
  }

  private async viewOf(tenant: TenantRef, teamId: string): Promise<TeamView> {
    return assertFound(await this.teams.findView(tenant, teamId), () => new TeamNotFound(teamId));
  }
}

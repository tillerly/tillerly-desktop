import { Injectable } from '@nestjs/common';
import type { OrganizationRole, MemberView } from '../members/members.types';
import type { OrganizationCount } from '../organizations/organizations.interface';
import type { PlatformCounts, PlatformRegistryFacts } from './platform.interface';
import type { OrganizationView } from '../organizations/organizations.types';
import type { TeamView } from '../teams/teams.types';
import type {
  PlatformOrganizationRegistry,
  PlatformOrganizationSummary,
  PlatformPersonView,
  PlatformTeamView,
} from './platform.types';

// The platform's views (D114), made of what each family answered of its own rows: an organization
// with its counts, and its registry. An organization a family has no row for counts none.
@Injectable()
export class PlatformMapper {
  toSummary(organization: OrganizationView, counts: PlatformCounts): PlatformOrganizationSummary {
    const { id } = organization;
    return {
      ...organization,
      admins: this.roleCountOf(counts, id, 'admin'),
      members: this.roleCountOf(counts, id, 'member'),
      teams: this.countOf(counts.teams, id),
      openInvitations: this.countOf(counts.invitations, id),
    };
  }

  toRegistry({
    organization,
    members,
    teams,
    invitations,
  }: PlatformRegistryFacts): PlatformOrganizationRegistry {
    return {
      ...organization,
      people: members.map((member) => this.toPerson(member)),
      teams: teams.map((team) => this.toTeam(team)),
      invitations,
    };
  }

  private toPerson({ id, name, email, role, deactivated }: MemberView): PlatformPersonView {
    return { id, name, email, role, deactivated };
  }

  private toTeam({ id, name, members }: TeamView): PlatformTeamView {
    return { id, name, members: members.length };
  }

  private roleCountOf(
    { roles }: PlatformCounts,
    organizationId: string,
    role: OrganizationRole,
  ): number {
    return this.countOf(
      roles.filter((count) => count.role === role),
      organizationId,
    );
  }

  private countOf(counts: readonly OrganizationCount[], organizationId: string): number {
    return counts.find((count) => count.organizationId === organizationId)?.count ?? 0;
  }
}

import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { NotAnOrganizationAdmin } from '../members.errors';
import type { CurrentMember, ReassignRightFacts } from '../members.interface';
import type { TenantKind } from '../../tenants/tenants.types';

// What a member's roles let them do (D41, D37, D50): one place says who an organization admin is and
// who an admin of a team is — for the guard of their routes, the rules of the teams and of the
// invitations, and the views that tell the dashboard — and who may move a member's work to another.
@Injectable()
export class MemberRolesUtils {
  // Who may reassign a member's work, the first that holds: its owner, an organization admin, a
  // team admin of a team the owner is in. Changing it stays its owner's alone (D68).
  private readonly reassignRights: readonly ((facts: ReassignRightFacts) => boolean)[] = [
    ({ viewer, ownerId }) => viewer.memberId === ownerId,
    ({ viewer }) => this.isOrganizationAdmin(viewer),
    ({ viewer, ownerTeamIds }) => ownerTeamIds.some((teamId) => this.isTeamAdmin(viewer, teamId)),
  ];

  // Who manages a tenant's settings and actors (D41): an organization's admin; a person's own
  // tenant, its owner.
  private readonly managesTenant: Record<TenantKind, (member: CurrentMember) => boolean> = {
    personal: () => true,
    organization: (member) => this.isOrganizationAdmin(member),
  };

  isOrganizationAdmin(member: CurrentMember): boolean {
    return member.organizationRole === 'admin';
  }

  // Whether the member is an admin of that team; of none when no team is named.
  isTeamAdmin(member: CurrentMember, teamId: string | null | undefined): boolean {
    return member.teams.some((team) => team.teamId === teamId && team.role === 'admin');
  }

  // Where work is moved from one to another at all: an organization; a person's own tenant has
  // no one else, and its Reassign routes refuse NOT_AN_ORGANIZATION.
  private readonly reassignsIn: Record<TenantKind, boolean> = {
    personal: false,
    organization: true,
  };

  mayReassign(facts: ReassignRightFacts): boolean {
    return (
      this.reassignsIn[facts.viewer.tenantKind] && this.reassignRights.some((right) => right(facts))
    );
  }

  adminRefusal(member: CurrentMember): DomainError | null {
    return this.managesTenant[member.tenantKind](member) ? null : new NotAnOrganizationAdmin();
  }
}

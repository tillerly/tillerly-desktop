import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { MemberNotFound } from '../../members/members.errors';
import { MemberRolesUtils } from '../../members/utils/member-roles.utils';
import { NotATeamAdmin, TeamNotFound } from '../teams.errors';
import type { TeamManagementFacts } from '../teams.interface';

// Who manages a team's members (D50): an organization admin, or an admin of that team, on a team and
// a member of their organization. The first row that does not hold is the refusal.
@Injectable()
export class TeamRulesUtils {
  private readonly manageRules: readonly Rule<TeamManagementFacts, DomainError>[] = [
    { holds: ({ teamFound }) => teamFound, refusal: ({ teamId }) => new TeamNotFound(teamId) },
    {
      holds: ({ manager, teamId }) =>
        this.roles.isOrganizationAdmin(manager) || this.roles.isTeamAdmin(manager, teamId),
      refusal: () => new NotATeamAdmin(),
    },
    {
      holds: ({ memberFound }) => memberFound,
      refusal: ({ memberId }) => new MemberNotFound(memberId),
    },
  ];

  constructor(private readonly roles: MemberRolesUtils) {}

  manageRefusal(facts: TeamManagementFacts): DomainError | null {
    return this.manageRules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}

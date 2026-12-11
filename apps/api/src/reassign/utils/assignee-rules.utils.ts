import { Injectable } from '@nestjs/common';
import { raise } from '../../common/assert';
import { NotAnOrganization } from '../../members/members.errors';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import type { OrganizationRole, MemberTeamView } from '../../members/members.types';
import {
  AssigneeNotEligible,
  ReassignNotAllowed,
  ReassignOnChosenBranch,
  ReassignRepositoriesMissing,
  ReassignWhileRunning,
} from '../reassign.errors';
import type {
  AssigneeFacts,
  EligibleAssignee,
  MoveFacts,
  ReassignAllowedFacts,
  ReassignFacts,
} from '../reassign.interface';

// The teams a member's work can go to another member through: any team of its owner for an
// organization admin; for anyone else, a team both its owner and they are in.
const TEAMS_WORK_GOES_THROUGH: Record<
  OrganizationRole,
  (ownerTeams: readonly MemberTeamView[], facts: AssigneeFacts) => string[]
> = {
  admin: (ownerTeams) => ownerTeams.map((team) => team.id),
  member: (ownerTeams, { viewer }) =>
    ownerTeams
      .filter((team) => viewer.teams.some((own) => own.teamId === team.id))
      .map((team) => team.id),
};

// Who may reassign it: asked when its dialog opens, and first of a Reassign.
const ALLOWED_RULES: readonly Rule<ReassignAllowedFacts, DomainError>[] = [
  { holds: ({ allowed }) => allowed, refusal: ({ title }) => new ReassignNotAllowed(title) },
];

// A Reassign, in the order it is told: who may, then who it goes to.
const REASSIGN_RULES: readonly Rule<ReassignFacts, DomainError>[] = [
  ...ALLOWED_RULES,
  {
    holds: ({ assigneeId, ownerId }) => assigneeId !== ownerId,
    refusal: ({ ownerName }) => new AssigneeNotEligible(ownerName, 'it is theirs already'),
  },
  {
    holds: ({ eligible }) => eligible,
    // A member of no organization of the viewer's is not named: what was sent is not said back.
    refusal: ({ assigneeName, ownerName }) =>
      new AssigneeNotEligible(
        assigneeName ?? 'That member',
        `they are in no team you may reassign ${ownerName}'s work through`,
      ),
  },
];

// A Reassign's work read again in its transaction: none of its sessions running, then none of
// its tickets on an existing branch chosen at Start — another member's Runner would push the branch
// one member chose, with their own login (D136) —, then a project of the new owner for each
// repository it is on.
const MOVE_RULES: readonly Rule<MoveFacts, DomainError>[] = [
  { holds: ({ running }) => !running, refusal: ({ title }) => new ReassignWhileRunning(title) },
  {
    holds: ({ chosenBranches }) => chosenBranches.length === 0,
    refusal: ({ title, chosenBranches }) =>
      new ReassignOnChosenBranch(title, chosenBranches[0] ?? ''),
  },
  {
    holds: ({ missing }) => missing.length === 0,
    refusal: ({ assigneeName, missing }) => new ReassignRepositoriesMissing(assigneeName, missing),
  },
];

// Who a member's work can be reassigned to, and whether a Reassign may happen.
@Injectable()
export class AssigneeRulesUtils {
  // The members but its owner who are in a team the work goes through, with those teams.
  eligibleOf(facts: AssigneeFacts): EligibleAssignee[] {
    const owner = facts.members.find((member) => member.id === facts.ownerId);
    // Reassign is an organization's: the guard refused it in a person's own tenant.
    const role = facts.viewer.organizationRole ?? raise(new NotAnOrganization());
    const through = TEAMS_WORK_GOES_THROUGH[role](owner?.teams ?? [], facts);
    return facts.members
      .filter((member) => member.id !== facts.ownerId)
      .map((member) => ({
        member,
        teams: member.teams.filter((team) => through.includes(team.id)),
      }))
      .filter((assignee) => assignee.teams.length > 0);
  }

  allowedRefusalOf(facts: ReassignAllowedFacts): DomainError | null {
    return ALLOWED_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  refusalOf(facts: ReassignFacts): DomainError | null {
    return REASSIGN_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  moveRefusalOf(facts: MoveFacts): DomainError | null {
    return MOVE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}

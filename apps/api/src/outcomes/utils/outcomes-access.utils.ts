import { Injectable } from '@nestjs/common';
import type { MemberStay, Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import { MemberNotFound } from '../../members/members.errors';
import { MemberRolesUtils } from '../../members/utils/member-roles.utils';
import type { TeamStayRecord } from '../../teams/teams.interface';
import { TeamNotFound } from '../../teams/teams.errors';
import { TOTAL_GROUP } from '../outcomes.constants';
import { OutcomesNotAllowed } from '../outcomes.errors';
import type { OutcomeAccessFacts, OutcomeScope } from '../outcomes.interface';
import type { OutcomeScopeKind, OutcomeSubjectView } from '../outcomes.types';
import type { TeamView } from '../../teams/teams.types';

// Who reads which Outcomes, and whose stays each figure counts: a member their own; a
// team's admin the team, and each member of it on their days in a team they administer; an admin of
// the organization the organization, every team and every member. The first row that does not hold is
// the refusal; a team or a member of no organization's is not found before anything is refused.
@Injectable()
export class OutcomesAccessUtils {
  private readonly rules: readonly Rule<OutcomeAccessFacts, DomainError>[] = [
    {
      holds: (facts) => facts.kind !== 'team' || this.teamOf(facts) !== undefined,
      refusal: ({ id }) => new TeamNotFound(id ?? ''),
    },
    {
      holds: (facts) =>
        facts.kind !== 'member' ||
        facts.members.some((member) => member.id === this.memberIdOf(facts)),
      refusal: (facts) => new MemberNotFound(this.memberIdOf(facts)),
    },
    {
      holds: (facts) => this.mayRead[facts.kind](facts),
      refusal: () => new OutcomesNotAllowed(),
    },
  ];

  private readonly mayRead: Record<OutcomeScopeKind, (facts: OutcomeAccessFacts) => boolean> = {
    organization: ({ viewer }) => this.roles.isOrganizationAdmin(viewer),
    team: ({ viewer, id }) =>
      this.roles.isOrganizationAdmin(viewer) || this.roles.isTeamAdmin(viewer, id),
    member: (facts) =>
      this.memberIdOf(facts) === facts.viewer.memberId ||
      this.roles.isOrganizationAdmin(facts.viewer) ||
      this.administered(facts).length > 0,
  };

  private readonly scopes: Record<OutcomeScopeKind, (facts: OutcomeAccessFacts) => OutcomeScope> = {
    organization: (facts) => this.organizationOf(facts),
    team: (facts) => this.teamScopeOf(facts),
    member: (facts) => this.memberScopeOf(facts),
  };

  constructor(private readonly roles: MemberRolesUtils) {}

  refusalOf(facts: OutcomeAccessFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // Once the rows held.
  scopeOf(facts: OutcomeAccessFacts): OutcomeScope {
    return this.scopes[facts.kind](facts);
  }

  // The organization: every member's whole history, deactivated ones included, and a row per team
  // counting its members on their days in it.
  private organizationOf({ viewer, members, teams, stays }: OutcomeAccessFacts): OutcomeScope {
    const rows = teams.map((team) => this.subject('team', team.id, team.name));
    return {
      subject: this.subject('organization', viewer.tenantId, null),
      stays: members
        .map((member) => this.always(TOTAL_GROUP, member.id))
        .concat(stays.map((stay) => this.stayIn(stay.teamId, stay))),
      rows,
    };
  }

  // A team: its members on their days in it, and a row per member who was ever in it.
  private teamScopeOf(facts: OutcomeAccessFacts): OutcomeScope {
    const team = this.teamOf(facts);
    const ofTeam = facts.stays.filter((stay) => stay.teamId === team?.id);
    const rows = new Map(
      ofTeam.map((stay) => [stay.memberId, this.subject('member', stay.memberId, stay.memberName)]),
    );
    return {
      subject: this.subject('team', team?.id ?? '', team?.name ?? null),
      stays: ofTeam
        .map((stay) => this.stayIn(TOTAL_GROUP, stay))
        .concat(ofTeam.map((stay) => this.stayIn(stay.memberId, stay))),
      rows: Array.from(rows.values()),
    };
  }

  // A member: their whole history for themselves and an admin of the organization; for a team's
  // admin, their days in the teams that admin administers.
  private memberScopeOf(facts: OutcomeAccessFacts): OutcomeScope {
    const memberId = this.memberIdOf(facts);
    const member = facts.members.find((candidate) => candidate.id === memberId);
    const whole =
      memberId === facts.viewer.memberId || this.roles.isOrganizationAdmin(facts.viewer);
    return {
      subject: this.subject('member', memberId, member?.name ?? null),
      stays: whole
        ? [this.always(TOTAL_GROUP, memberId)]
        : this.administered(facts).map((stay) => this.stayIn(TOTAL_GROUP, stay)),
      rows: [],
    };
  }

  // The asked member's stays in the teams the viewer administers.
  private administered(facts: OutcomeAccessFacts): TeamStayRecord[] {
    const memberId = this.memberIdOf(facts);
    return facts.stays.filter(
      (stay) => stay.memberId === memberId && this.roles.isTeamAdmin(facts.viewer, stay.teamId),
    );
  }

  private teamOf({ id, teams }: OutcomeAccessFacts): TeamView | undefined {
    return teams.find((team) => team.id === id);
  }

  // A member asked by id, else the viewer.
  private memberIdOf({ id, viewer }: OutcomeAccessFacts): string {
    return id ?? viewer.memberId;
  }

  private stayIn(group: string, stay: TeamStayRecord): MemberStay {
    return { group, memberId: stay.memberId, from: stay.joinedAt, to: stay.leftAt };
  }

  private always(group: string, memberId: string): MemberStay {
    return { group, memberId, from: null, to: null };
  }

  private subject(kind: OutcomeScopeKind, id: string, name: string | null): OutcomeSubjectView {
    return { kind, id, name };
  }
}

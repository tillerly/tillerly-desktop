import { Injectable } from '@nestjs/common';
import { ACTOR_SLOTS, REQUIRED_ROLES } from '../../../actors/actor-definitions.constants';
import type { Rule } from '../../../common/common.interface';
import { CLOSED_TICKET_STATUSES } from '../../../work/work.constants';
import { CONNECTOR_ROLE_NAMES } from '../planning.constants';
import type { Blocked, ProjectTargetFacts } from '../planning.interface';
import { BlockedUtils } from './blocked.utils';

const missingRolesOf = ({ run, project }: ProjectTargetFacts): string[] =>
  REQUIRED_ROLES[run.actor.type]
    .filter((role) => project.connectors[role] === null)
    .map((role) => CONNECTOR_ROLE_NAMES[role]);

// What a session on a project waits for, in the order it is told: the first rule that does not hold
// blocks it, or drops it when there is nothing left to do.
@Injectable()
export class ProjectTargetRulesUtils {
  constructor(private readonly blocked: BlockedUtils) {}

  private readonly beforeStart: readonly Rule<ProjectTargetFacts, Blocked>[] = [
    {
      // A member's runs work on their own projects (D48): a run left on another's has nothing to do.
      holds: ({ run, project }) => run.owner.memberId === project.memberId,
      refusal: ({ project }) =>
        this.blocked.of(`${project.name} is another member's project: their runs work on it`, true),
    },
    {
      // A project on no code host is not shown, and no agent works on it.
      holds: ({ project }) => project.codeHostRepo !== null,
      refusal: ({ project }) =>
        this.blocked.of(`${project.name} is on no code host: no agent works on it`, true),
    },
    {
      holds: ({ project }) => project.present,
      refusal: ({ project }) =>
        this.blocked.of(`${project.name} is no longer in the repositories folder`),
    },
    {
      holds: ({ project }) => project.enabled,
      refusal: ({ project }) =>
        this.blocked.of(
          `${project.name} is disabled: enable it on Settings › Projects, or cancel this run`,
        ),
    },
    {
      holds: (facts) => missingRolesOf(facts).length === 0,
      refusal: (facts) =>
        this.blocked.of(
          `${facts.project.name} has no ${missingRolesOf(facts).join(' and ')} connector: choose it on Settings › Projects, or cancel this run`,
        ),
    },
    {
      holds: ({ run, project }) => run.actor.type !== 'resolver' || Boolean(project.baseBranch),
      refusal: ({ project }) =>
        this.blocked.of(
          `${project.name} has no base branch: choose one on Settings › Projects (D120)`,
        ),
    },
  ];

  private readonly beforeTicket: readonly Rule<ProjectTargetFacts, Blocked>[] = [
    {
      holds: ({ run }) => !run.planTicketId || Boolean(run.planTicket?.ticketKey),
      refusal: () =>
        this.blocked.of('The planned ticket of this run is not on its tracker yet', true),
    },
    {
      // A review or a resumption queued before its ticket was merged or declined: its pull request is
      // closed, and a session would push to a branch that is gone.
      holds: ({ run }) =>
        !run.followUpTicket || !CLOSED_TICKET_STATUSES.includes(run.followUpTicket.status),
      refusal: ({ run }) =>
        this.blocked.of(
          `${run.followUpTicket?.key} was ${run.followUpTicket?.status} meanwhile: nothing left to follow up`,
          true,
        ),
    },
    {
      // A resolver its owner turned off, or that the organization's maximum turned off (D72): the
      // session waits for it, its ticket held there, never moved to another resolver (D58). Last: a
      // session with nothing left to do is dropped, never left waiting for its resolver.
      holds: ({ run, instances }) => ACTOR_SLOTS[run.actor.type] === 'one' || run.slot <= instances,
      refusal: ({ run }) =>
        this.blocked.of(
          `Resolver ${run.slot} of ${run.ownerName} is off: raise the resolvers on Settings › Harness`,
        ),
    },
  ];

  // What blocks the session before anything is prepared.
  blockerOf(facts: ProjectTargetFacts): Blocked | null {
    return this.beforeStart.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  // What blocks it next: its ticket, then its resolver.
  ticketBlockerOf(facts: ProjectTargetFacts): Blocked | null {
    return this.beforeTicket.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}

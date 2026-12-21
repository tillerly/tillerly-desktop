import { Injectable } from '@nestjs/common';
import type { Rule } from '../../common/common.interface';
import type { DomainError } from '../../common/domain-error';
import {
  AmbiguousRepositoryName,
  DocumentationProjectNotInPlan,
  EpicFixedByPublishedTickets,
  PlanChangedMeanwhile,
  PlanNotFound,
  PlanNotYours,
  PlanOfABuilderTicket,
  PlanTicketInBuilder,
  PlanWithoutPlanner,
  PlanWithoutRepository,
  RepositoryNotEnabled,
  TicketOfRemovedRepository,
  UnknownRepositoryNames,
} from '../plans.errors';
import type {
  DocumentationChoice,
  NamedRepositories,
  PlanChangeFacts,
  PlanBuilderStep,
  PlanDeleteFacts,
  PlanRecord,
} from '../plans.interface';
import type { CreatePlanBody } from '../plans.types';
import { BUILDER_SKIPPED } from '../plans.constants';
import type { HeldPlanFacts } from '../plans-internal.interface';

// The repository a plan publishes on is none, or one of its repositories.
const DOCUMENTATION_RULE: Rule<DocumentationChoice, DomainError> = {
  holds: ({ documentationProjectId, repositories }) =>
    !documentationProjectId || repositories.includes(documentationProjectId),
  refusal: () => new DocumentationProjectNotInPlan(),
};

// A ticket of the plan in a repository the change takes out of it.
const orphanOf = ({ plan, repositories }: PlanChangeFacts) =>
  plan.tickets.find((ticket) => !repositories.includes(ticket.projectId));

// The epic changes while a ticket of the plan is published under the one it has.
const movesPublishedEpic = (plan: PlanRecord, epicKey: string | null | undefined): boolean =>
  epicKey !== undefined &&
  epicKey !== plan.epicKey &&
  plan.tickets.some((ticket) => ticket.ticketKey);

// A repository the change adds that is not enabled.
const disabledOf = ({ added }: PlanChangeFacts) => added.find((project) => !project.enabled);

// The names the planner gives that are none of the member's projects, and the first that is several.
const unknownOf = ({ matches }: NamedRepositories) =>
  matches.filter(({ projects }) => projects.length === 0).map(({ name }) => name);
const ambiguousOf = ({ matches }: NamedRepositories) =>
  matches.find(({ projects }) => projects.length > 1);

// What a change of a plan must respect, in the order it is refused: the plan keeps a repository; a
// repository joins the plan only enabled; a repository leaves it only without tickets in it; the epic changes only while no
// ticket is published under it; the repository it publishes on is one of its repositories once the
// change is made.
const CHANGE_RULES: readonly Rule<PlanChangeFacts, DomainError>[] = [
  {
    holds: ({ repositories }) => repositories.length > 0,
    refusal: () => new PlanWithoutRepository(),
  },
  {
    holds: (facts) => disabledOf(facts) === undefined,
    refusal: (facts) => new RepositoryNotEnabled(disabledOf(facts)?.name ?? ''),
  },
  {
    holds: (facts) => orphanOf(facts) === undefined,
    refusal: (facts) => {
      const orphan = orphanOf(facts);
      return new TicketOfRemovedRepository(orphan?.position ?? 0, orphan?.project.name ?? '');
    },
  },
  {
    holds: ({ plan, input }) => !movesPublishedEpic(plan, input.epicKey),
    refusal: () => new EpicFixedByPublishedTickets(),
  },
  {
    holds: ({ input, repositories }) =>
      DOCUMENTATION_RULE.holds({
        documentationProjectId: input.documentationProjectId,
        repositories,
      }),
    refusal: () => new DocumentationProjectNotInPlan(),
  },
];

// A ticket of the plan whose Builder ticket is active (D80).
const inBuilderOf = ({ plan }: PlanDeleteFacts) => plan.tickets.find((ticket) => ticket.inBuilder);

// Why a write that holds the plan matched nothing, as a fresh read would have refused it: gone,
// another member's (a Reassign moved it), being published (a draft's write).
const HELD_RULES: readonly Rule<HeldPlanFacts, DomainError>[] = [
  { holds: ({ plan }) => plan !== null, refusal: ({ id }) => new PlanNotFound(id) },
  {
    holds: ({ plan, viewer }) => plan?.owner.memberId === viewer.memberId,
    refusal: ({ plan }) => new PlanNotYours(plan?.title ?? ''),
  },
  { holds: ({ plan }) => plan?.status !== 'publishing', refusal: ({ publishing }) => publishing },
];

// What deleting a plan from Plans must respect, once its owner asks (PlansService.getOwnedOrThrow):
// the plan of a Builder ticket goes only with it, by its cancel — PostgreSQL holds it too:
// builder_tickets.plan_id does not cascade; and no ticket of the plan is active in the Builder
// (D80), where its cancel stops it first.
const DELETE_RULES: readonly Rule<PlanDeleteFacts, DomainError>[] = [
  {
    holds: ({ plan }) => plan.builderTicket === null,
    refusal: ({ plan }) => new PlanOfABuilderTicket(plan.builderTicket?.key ?? ''),
  },
  {
    holds: (facts) => inBuilderOf(facts) === undefined,
    refusal: (facts) => {
      const ticket = inBuilderOf(facts);
      return new PlanTicketInBuilder(ticket?.position ?? 0, ticket?.ticketKey ?? '');
    },
  },
];

// What a message to a plan's planner must respect: the plan has one — not the plan of a ticket started
// without a plan in the Builder, which only holds it. Never moved afterwards: no reaction moves its plan
// Step from skipped, and its plan goes with its cancel.
const MESSAGE_RULES: readonly Rule<PlanRecord, DomainError>[] = [
  {
    holds: (plan) => plan.builderTicket?.startedWithoutPlan !== true,
    refusal: (plan) => new PlanWithoutPlanner(plan.builderTicket?.key ?? ''),
  },
];

// The repositories the planner adds are named after the member's projects, each name one of them.
const NAMES_RULES: readonly Rule<NamedRepositories, DomainError>[] = [
  {
    holds: (named) => unknownOf(named).length === 0,
    refusal: (named) =>
      new UnknownRepositoryNames(
        unknownOf(named),
        named.projects.map((project) => project.name),
      ),
  },
  {
    holds: (named) => ambiguousOf(named) === undefined,
    refusal: (named) => {
      const match = ambiguousOf(named);
      return new AmbiguousRepositoryName(
        match?.name ?? '',
        (match?.projects ?? []).map((project) => project.codeHostRepo ?? project.name),
      );
    },
  },
];

// What a new plan must respect: the repository it publishes on is one of those it names.
const CREATE_RULES: readonly Rule<DocumentationChoice, DomainError>[] = [DOCUMENTATION_RULE];

// The refusals of a plan, rule tables in order: of a new plan, of a change, of the names the
// planner adds, of a delete, and of a held write that matched nothing.
//
// `heldRefusal` says why: gone, another member's, being published, else `PlanChangedMeanwhile`.
@Injectable()
export class PlanRulesUtils {
  // A new plan publishes on one of the repositories it names, or on none chosen.
  createRefusal({ documentationProjectId, projectIds }: CreatePlanBody): DomainError | null {
    const choice = { documentationProjectId, repositories: projectIds };
    return CREATE_RULES.find((rule) => !rule.holds(choice))?.refusal(choice) ?? null;
  }

  changeRefusal(facts: PlanChangeFacts): DomainError | null {
    return CHANGE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  namesRefusal(named: NamedRepositories): DomainError | null {
    return NAMES_RULES.find((rule) => !rule.holds(named))?.refusal(named) ?? null;
  }

  // Every rule holding again, what kept the write out at its instant is over: a Reassign there and
  // back, a publishing that ended meanwhile.
  heldRefusal(facts: HeldPlanFacts): DomainError {
    return (
      HELD_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ??
      new PlanChangedMeanwhile(facts.plan?.title ?? '')
    );
  }

  // Whether a plan's Builder ticket was started without a plan (D228): its plan Step skipped.
  startedWithoutPlan(planSteps: readonly PlanBuilderStep[]): boolean {
    return planSteps.some(({ state }) => state === BUILDER_SKIPPED);
  }

  messageRefusal(plan: PlanRecord): DomainError | null {
    return MESSAGE_RULES.find((rule) => !rule.holds(plan))?.refusal(plan) ?? null;
  }

  deleteRefusal(facts: PlanDeleteFacts): DomainError | null {
    return DELETE_RULES.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }
}

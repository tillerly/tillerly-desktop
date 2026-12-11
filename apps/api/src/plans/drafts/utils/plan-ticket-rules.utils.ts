import { Injectable } from '@nestjs/common';
import type { Rule } from '../../../common/common.interface';
import type { DomainError } from '../../../common/domain-error';
import {
  BlockingOrderBroken,
  DependentsMustFollow,
  ImportedPlanHoldsOneTicket,
  PublishedTicketKeepsRepository,
  PublishedTicketKeepsType,
  RepositoryNotInPlan,
  TicketDraftNotFound,
  UnknownBlockingTickets,
} from '../drafts.errors';
import type { TicketSaveFacts } from '../drafts.interface';
import { PlanDraftsUtils } from './plan-drafts.utils';

// What a saved ticket must respect, in the order it is refused. A published ticket can be edited
// too, but it keeps its repository and its type.
@Injectable()
export class PlanTicketRulesUtils {
  private readonly rules: readonly Rule<TicketSaveFacts, DomainError>[] = [
    {
      holds: ({ plan, input }) => plan.projects.some((project) => project.id === input.projectId),
      refusal: () => new RepositoryNotInPlan(),
    },
    {
      holds: ({ plan, id }) =>
        id !== undefined || !plan.tickets.some((ticket) => ticket.origin === 'imported'),
      refusal: () => new ImportedPlanHoldsOneTicket(),
    },
    {
      holds: ({ id, existing }) => !id || existing !== undefined,
      refusal: ({ id }) => new TicketDraftNotFound(id ?? ''),
    },
    {
      holds: ({ existing, input }) =>
        !existing?.ticketKey || input.projectId === existing.projectId,
      refusal: ({ existing }) =>
        new PublishedTicketKeepsRepository(existing?.ticketKey ?? '', existing?.project.name ?? ''),
    },
    {
      holds: ({ existing, input }) => !existing?.ticketKey || input.type === existing.type,
      refusal: ({ existing }) =>
        new PublishedTicketKeepsType(existing?.ticketKey ?? '', existing?.type ?? ''),
    },
    {
      holds: ({ unknownBlockers }) => unknownBlockers.length === 0,
      refusal: ({ unknownBlockers }) => new UnknownBlockingTickets(unknownBlockers),
    },
    {
      holds: (facts) => this.orderProblemOf(facts) === null,
      refusal: (facts) => new BlockingOrderBroken(this.orderProblemOf(facts) ?? ''),
    },
    {
      holds: ({ earlyDependents }) => earlyDependents.length === 0,
      refusal: ({ earlyDependents }) =>
        new DependentsMustFollow(earlyDependents.map((ticket) => ticket.position)),
    },
  ];

  constructor(private readonly drafts: PlanDraftsUtils) {}

  refusalOf(facts: TicketSaveFacts): DomainError | null {
    return this.rules.find((rule) => !rule.holds(facts))?.refusal(facts) ?? null;
  }

  private orderProblemOf({ id, position, blockers }: TicketSaveFacts): string | null {
    return this.drafts.dependencyProblem({ ticketId: id ?? null, position, blockers });
  }
}

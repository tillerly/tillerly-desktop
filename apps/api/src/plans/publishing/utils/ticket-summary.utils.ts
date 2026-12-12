import { Injectable } from '@nestjs/common';
import { RepositoryNameUtils } from '../../../projects/utils/repository-name.utils';
import type { PlanTicketRecord } from '../../plans.interface';
import type { PlanTicketOrigin, PlanTicketType } from '../../plans.types';
import type { TicketSummaryInput } from '../publishing.interface';

// The summary of a ticket of a plan on its tracker, by where it comes from. A planned ticket follows
// ship-design, with the repository's short name (RepositoryNameUtils): "checkout-api |
// order-indexer | T1 - add a normalized keyword field". An imported ticket keeps its own: its title,
// as the tracker had it or as the revision changed it.
const SUMMARY_FORMATS: Record<PlanTicketOrigin, (input: TicketSummaryInput) => string> = {
  planned: ({ repoName, impactedService, position, title }) =>
    `${repoName} | ${impactedService} | T${position} - ${title}`.trim(),
  imported: ({ title }) => title,
};

// The summary of a ticket on its tracker — `summaryOf`, and `ofTicket` of a plan's ticket and its
// repository — and the issue type of a planned ticket (`issueTypeOf`).
@Injectable()
export class TicketSummaryUtils {
  constructor(private readonly names: RepositoryNameUtils) {}

  summaryOf({ codeHostRepo, ...input }: TicketSummaryInput): string {
    return SUMMARY_FORMATS[input.origin]({
      ...input,
      codeHostRepo,
      repoName: this.names.shortNameOf({ name: input.repoName, codeHostRepo }),
    });
  }

  // The summary of a ticket of a plan, from its repository: what its view shows and the publisher
  // writes.
  ofTicket(ticket: PlanTicketRecord): string {
    return this.summaryOf({
      origin: ticket.origin,
      repoName: ticket.project.name,
      codeHostRepo: ticket.project.codeHostRepo,
      impactedService: ticket.impactedService,
      position: ticket.position,
      title: ticket.title,
    });
  }

  issueTypeOf(type: PlanTicketType): string {
    return type.charAt(0).toUpperCase() + type.slice(1);
  }
}

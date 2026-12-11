import { Injectable } from '@nestjs/common';
import type {
  MatchableTicket,
  RepositoryMatch,
  RepositoryMatchInput,
  RepositoryRule,
} from '../projects.interface';

// The repository rule (D132): a ticket can start in every project whose Tickets filter is on its
// tracker's project — the rules given are those of the ticket's site —, and the filter reads it
// when, besides, the filter has no label or the ticket carries it. A project without Tickets has no
// rule. Keys and labels are compared ignoring case and the spaces around them.
@Injectable()
export class RepositoryMatchUtils {
  // The projects a ticket can start in: those whose filter reads it first, then the others, each
  // part in the order of the rules.
  matchesOf<T extends RepositoryRule>({
    ticket,
    rules,
  }: RepositoryMatchInput<T>): RepositoryMatch<T>[] {
    const matches = rules
      .filter((rule) => this.same(ticket.projectKey ?? '', rule.projectKey))
      .map((rule) => ({ rule, read: this.labelled(rule, ticket) }));
    return [...matches.filter(({ read }) => read), ...matches.filter(({ read }) => !read)];
  }

  private labelled(rule: RepositoryRule, ticket: MatchableTicket): boolean {
    return rule.label === null || ticket.labels.some((label) => this.same(label, rule.label ?? ''));
  }

  private same(a: string, b: string): boolean {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }
}

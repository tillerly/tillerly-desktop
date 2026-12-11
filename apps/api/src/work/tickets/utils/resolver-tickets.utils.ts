import { Injectable } from '@nestjs/common';
import type { PullRequest } from '../../../connectors/code-hosts/code-hosts.interface';
import type {
  ResolverPullRequest,
  ResolverState,
  ResolverTickets,
  TicketRecord,
} from '../../work.interface';

// What a resolver's slot sees on its project, as its workflow tools ask it: its own tickets apart
// from the other resolvers', and the pull requests of the open tickets' branches with the ticket of
// each. A pull request of no ticket's branch is never shown to a resolver (D123, D136).
@Injectable()
export class ResolverTicketsUtils {
  // The open tickets of the project split by the slot that holds them.
  stateOf({ open, recentlyClosed }: ResolverTickets, slot: number): ResolverState {
    return {
      own: open.filter((ticket) => ticket.slot === slot),
      otherResolvers: open.filter((ticket) => ticket.slot !== slot),
      recentlyClosed,
    };
  }

  // The open pull requests whose source branch is an open ticket's, each with that ticket: a branch
  // is one open ticket's in the organization (D136).
  pullRequestsOf(
    pullRequests: readonly PullRequest[],
    tickets: readonly TicketRecord[],
  ): ResolverPullRequest[] {
    return pullRequests.flatMap((pr) =>
      tickets
        .filter((ticket) => ticket.branch === pr.sourceBranch)
        .map((ticket) => this.ofTicket(pr, ticket)),
    );
  }

  private ofTicket(pr: PullRequest, ticket: TicketRecord): ResolverPullRequest {
    return {
      id: pr.id,
      title: pr.title,
      state: pr.state,
      sourceBranch: pr.sourceBranch,
      destinationBranch: pr.destinationBranch,
      author: pr.author,
      authorIds: pr.authorIds,
      createdOn: pr.createdOn,
      updatedOn: pr.updatedOn,
      mergeCommit: pr.mergeCommit,
      headCommit: pr.headCommit,
      trackedBy: { ticketKey: ticket.key, resolver: ticket.slot },
    };
  }
}

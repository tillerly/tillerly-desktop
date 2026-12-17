import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../../common/utils/optional.utils';
import type { PullRequest } from '../../../connectors/code-hosts/code-hosts.interface';
import { CLOSED_PULL_REQUEST_STATES } from '../../work.constants';
import {
  OPEN_PULL_REQUEST_OUTCOMES,
  OPEN_PULL_REQUEST_STATE,
} from '../pull-request-sync.constants';
import type { FollowedTicket } from '../../work.interface';
import type { PullRequestOutcome } from '../pull-request-sync.types';

// Which pull request on the code host is a ticket's, and what it does to it.
@Injectable()
export class PullRequestMatchUtils {
  constructor(private readonly optional: OptionalUtils) {}

  // The pull request of the ticket's lifecycle among some: of its branch, an open one before any other,
  // then the newest. An open one counts whenever it was created, so that a ticket started on an
  // existing branch takes its open pull request (D136); a merged or closed one only when created since
  // the ticket was claimed — a branch name comes back, with the pull request of the lifecycle before.
  // One whose creation the code host does not say is taken, after those it dates.
  ofLifecycle(
    pullRequests: readonly PullRequest[],
    { branch, claimedAt }: Pick<FollowedTicket, 'branch' | 'claimedAt'>,
  ): PullRequest | undefined {
    return pullRequests
      .filter((pr) => branch !== null && pr.sourceBranch === branch)
      .filter(
        (pr) =>
          pr.state === OPEN_PULL_REQUEST_STATE ||
          pr.createdOn === null ||
          Date.parse(pr.createdOn) >= claimedAt.getTime(),
      )
      .sort(
        (a, b) =>
          Number(b.state === OPEN_PULL_REQUEST_STATE) -
            Number(a.state === OPEN_PULL_REQUEST_STATE) ||
          this.createdAtOf(b) - this.createdAtOf(a),
      )
      .at(0);
  }

  // When it was created, to compare: the beginning of time when the code host does not say.
  private createdAtOf({ createdOn }: PullRequest): number {
    return createdOn === null ? 0 : Date.parse(createdOn);
  }

  // The pull request the ticket already has, among some.
  ofId(
    pullRequests: readonly PullRequest[],
    { pullRequestId }: Pick<FollowedTicket, 'pullRequestId'>,
  ): PullRequest | undefined {
    return pullRequests.find((pr) => pr.id === pullRequestId);
  }

  // The head the ticket's pull request moved to, as the code host abbreviates it: none when the code
  // host says no head, or when the abbreviation still prefixes the head the ticket holds.
  movedHeadsOf(
    { headCommit }: Pick<FollowedTicket, 'headCommit'>,
    { headCommit: head }: PullRequest,
  ): string[] {
    return this.optional
      .listOf(head)
      .filter((abbreviated) => abbreviated !== '' && !headCommit?.startsWith(abbreviated));
  }

  outcomeOf(
    { status }: Pick<FollowedTicket, 'status'>,
    { state }: PullRequest,
  ): PullRequestOutcome {
    if (CLOSED_PULL_REQUEST_STATES[state] !== undefined) {
      return 'closed';
    }
    return state === OPEN_PULL_REQUEST_STATE
      ? (OPEN_PULL_REQUEST_OUTCOMES[status] ?? 'ignored')
      : 'ignored';
  }
}

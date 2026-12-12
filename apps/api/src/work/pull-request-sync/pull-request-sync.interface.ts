import type { FollowedTicket } from '../work.interface';
import type { PullRequest } from '../../connectors/code-hosts/code-hosts.interface';

// A followed ticket and the pull request found for it on the code host.
export interface FoundPullRequest {
  ticket: FollowedTicket;
  pullRequest: PullRequest;
}

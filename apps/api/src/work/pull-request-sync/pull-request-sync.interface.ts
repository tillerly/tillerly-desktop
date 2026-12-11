import type { FollowedTicket } from '../work.interface';
import type { PullRequest } from '../../connectors/code-hosts/code-hosts.interface';

// A followed ticket and the pull request found for it on the code host.
export interface FoundPullRequest {
  ticket: FollowedTicket;
  pullRequest: PullRequest;
}

// One repository's or one ticket's share of a code host tick, and what to do when it fails alone.
export interface IsolatedWork {
  work: () => Promise<void>;
  skipped: (cause: string) => void;
}

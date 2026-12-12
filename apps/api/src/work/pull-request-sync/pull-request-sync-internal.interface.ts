import type { CodeHost } from '../../connectors/code-hosts/code-host.port';
import type { PullRequest } from '../../connectors/code-hosts/code-hosts.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { FollowedTicket } from '../work.interface';

// One repository as the pull request watch's walk hands it to its steps (D192): its owner's code
// host, its open pull requests as one read of that code host found them, and the tickets on it.
export interface WalkedRepository {
  owner: OwnerRef;
  host: CodeHost;
  repo: string;
  open: readonly PullRequest[];
  tickets: readonly FollowedTicket[];
}

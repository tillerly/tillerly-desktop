import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { CiBuild } from '../../connectors/ci/ci.interface';
import type { BuildState } from '../../connectors/ci/ci.types';

// A ticket whose builds the build sync follows: its pull request is open, its head commit known,
// and its repository has a git remote.
export interface BuildFollowedTicket {
  id: string;
  // Whose ticket it is: its builds are read with their credential (D31).
  owner: OwnerRef;
  projectId: string;
  key: string;
  headCommit: string;
  remoteUrl: string;
}

// What one CI provider answered for the head commit of a ticket.
export interface BuildsRead {
  ticket: BuildFollowedTicket;
  provider: string;
  builds: CiBuild[];
}

// A build of a ticket, as the head commit's state is folded from.
// A build as the fold reads it: which pipeline of which provider, and its number there — a rebuild
// gets a higher one.
export interface CommitBuild {
  provider: string;
  pipeline: string;
  number: number;
  commit: string;
  state: BuildState;
}

// One ticket's share of a build sync's tick for one provider: a failure of its own goes to
// `skipped`, with its cause; one that would refuse the owner's other tickets — a status among the
// provider's refusedStatuses, or its rate limit — is thrown on.
export interface IsolatedBuildWork {
  work: () => Promise<void>;
  skipped: (cause: string) => void;
  refusedStatuses: readonly number[];
}

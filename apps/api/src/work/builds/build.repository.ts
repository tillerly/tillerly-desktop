import type { TenantRef } from '../../tenancy/tenancy.interface';
import type { BuildFollowedTicket, BuildsRead } from './builds.interface';

// The CI builds of the tickets' head commits, as the build sync last read them.
export abstract class BuildRepository {
  // The organizations with tickets to follow: the build sync runs in these only.
  abstract tenantsFollowed(): Promise<TenantRef[]>;

  // The `pr_open` tickets with a head commit, of the projects with a git remote.
  abstract followed(tenant: TenantRef): Promise<BuildFollowedTicket[]>;

  // Stores what a provider answered, and announces BuildChanged when the folded state of the
  // ticket's head commit moved.
  abstract record(read: BuildsRead): Promise<void>;
}

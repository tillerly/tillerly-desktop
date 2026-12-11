import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { RunRefusals, RunRefusalsQuery } from './refusals.interface';

// What a member's sessions were refused (D155): the tools their harness denied and the hosts their
// Runner's proxy refused, read from the rows their runs left (run_permission_denials, runs_hosts).
export abstract class RunRefusalRepository {
  // Two statements, whatever the number of runs.
  abstract of(owner: OwnerRef, query: RunRefusalsQuery): Promise<RunRefusals>;
}

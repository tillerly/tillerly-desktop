import type { QueryKey } from '@tanstack/react-query';
import { inTenant } from '@/lib/query/tenant-key';

// A person's Runner is no tenant's (D175): its reads have no tenant in their keys.
const RUNNERS: QueryKey = ['runners'];

// The query keys of Settings › Runner, every one under `all`: the person's Runner, the Runner
// asking with a code, and the worktrees of the tenant shown.
export const runnerKeys = {
  all: RUNNERS,
  mine: ['runners', 'mine'],
  // The Runner asking with a code (D77): read once per whole code typed.
  pairing: (code: string) => ['runners', 'pairing', code],
  // The worktrees of the member's Runner, listed in the tenant shown: read again once a
  // Runner is paired or revoked.
  get worktrees() {
    return inTenant(['runners', 'worktrees']);
  },
};

// What a pairing or a revocation changes of the Runner's reads: the person's, and the worktrees of
// the tenant shown.
export const runnerWrites = (): readonly QueryKey[] => [runnerKeys.all, runnerKeys.worktrees];

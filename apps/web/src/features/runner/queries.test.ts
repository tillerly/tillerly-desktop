import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { usePairRunner, useRevokeRunner } from './queries';

// What a pairing or a revocation reads again, the runner effect
// (D197): the Runner, its worktrees, the sessions it ends and the alerts.

// A pairing nothing follows but its reads.
const usePairRunnerToldNobody = () => usePairRunner(() => undefined);

describe("the member's Runner paired or revoked", () => {
  test.each([
    ['paired', () => invalidatedBy(usePairRunnerToldNobody, { code: 'ABCD-2345' })],
    ['revoked', () => invalidatedBy(useRevokeRunner, undefined)],
  ])(
    'Given the Runner %s, when the API took it, then the Runner, its worktrees, the sessions and the alerts are read again',
    async (_write, run) => {
      expect(await run()).toEqual(['runs', 'overview', 'runner', 'worktrees']);
    },
  );
});

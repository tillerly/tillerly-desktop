import { describe, expect, test } from 'vitest';
import { invalidatedBy, staleAfterRefusalOf } from '@/test/invalidation';
import { usePairRunner, useRefreshWorktrees, useRemoveWorktree, useRevokeRunner } from './queries';

// What Refresh and Delete of the worktrees read again: the worktrees alone when the API took them,
// the Runner and the worktrees when it refused them. A pairing or a revocation, the runner effect
// (D197): the Runner, its worktrees, the sessions it ends and the alerts.

describe("the member's Runner paired or revoked", () => {
  test.each([
    ['paired', () => invalidatedBy(usePairRunner, { code: 'ABCD-2345' })],
    ['revoked', () => invalidatedBy(useRevokeRunner, undefined)],
  ])(
    'Given the Runner %s, when the API took it, then the Runner, its worktrees, the sessions and the alerts are read again',
    async (_write, run) => {
      expect(await run()).toEqual(['runs', 'overview', 'runner', 'worktrees']);
    },
  );
});

describe("the writes of the member's Runner's worktrees", () => {
  test.each([
    ['Refresh', () => invalidatedBy(useRefreshWorktrees, undefined)],
    ['a Delete', () => invalidatedBy(useRemoveWorktree, '0123456789abcdef')],
  ])(
    'Given %s the API took, then only the worktrees are read again: they say the answer is awaited',
    async (_write, run) => {
      expect(await run()).toEqual(['worktrees']);
    },
  );

  test.each([
    ['Refresh', () => staleAfterRefusalOf(useRefreshWorktrees, undefined)],
    ['a Delete', () => staleAfterRefusalOf(useRemoveWorktree, '0123456789abcdef')],
  ])(
    'Given %s the API refused, then the Runner and the worktrees are read again: it went offline, a session started, or the worktree is gone',
    async (_write, run) => {
      expect(await run()).toEqual(['runner', 'worktrees']);
    },
  );
});

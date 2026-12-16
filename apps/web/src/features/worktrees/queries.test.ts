import { describe, expect, test } from 'vitest';
import { invalidatedBy, staleAfterRefusalOf } from '@/test/invalidation';
import { useRefreshWorktrees, useRemoveWorktree } from './queries';

// What Refresh and Delete of the worktrees read again: the worktrees alone when the API took them,
// the Runner and the worktrees when it refused them.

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

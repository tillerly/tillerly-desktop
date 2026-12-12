import { describe, expect, test } from 'vitest';
import { worktreeView } from '@/mocks/fixtures/runner';
import { placeOf, worktreeFactsOf, worktreeSafetyOf, worktreeSummaryOf } from './worktree-detail';

// A worktree on Settings › Runner: its row's word in its order, where it is, its facts — the layout
// only when old, a repository of no project said — and the line saying whether it is safe to
// delete.

describe('a worktree on Settings › Runner', () => {
  test.each([
    [
      'its deletion awaited, before a session keeping it',
      { inUse: true, removal: { answer: 'waiting' as const, failure: null } },
      'removing',
    ],
    ['a session keeping it, before its changes', { inUse: true, uncommitted: true }, 'inUse'],
    ['git not read', { uncommitted: null, unread: 'git' as const }, 'unread'],
    ['changes not committed', { uncommitted: true }, 'changed'],
    ['commits not pushed', { notPushed: 2 }, 'changed'],
    ['its work all on the code host', {}, 'clean'],
  ])(
    'Given a worktree with %s, when its row says its state, then it is one word',
    (_, overrides, summary) => {
      expect(worktreeSummaryOf(worktreeView(overrides))).toBe(summary);
    },
  );

  test('Given a worktree, when its row says where it is, then from its repository’s folder of tickets on; its last folder when no folder is its repository’s', () => {
    expect(placeOf(worktreeView())).toBe('checkout.tickets/slot-1/PAY-123');
    expect(
      placeOf({
        path: '/Users/you/projects/checkout.auto-resolver/PAY-9',
        repository: 'checkout',
      }),
    ).toBe('checkout.auto-resolver/PAY-9');
    expect(placeOf({ path: '/Users/you/elsewhere/PAY-9', repository: 'checkout' })).toBe('PAY-9');
  });

  test('Given the worktree chosen, when its facts are said, then its project, branch, git state and last commit — its layout only when it is an old one, a repository of no project said', () => {
    // Its git state a sentence of several phrases: it wraps.
    expect(worktreeFactsOf(worktreeView())[2].wraps).toBe(true);
    expect(worktreeFactsOf(worktreeView()).map((fact) => [fact.label, fact.value])).toEqual([
      ['Project', 'checkout'],
      ['Branch', 'fix/PAY-123'],
      ['Git state', 'Clean'],
      ['Last commit', '2 hours ago'],
    ]);
    const old = worktreeFactsOf(
      worktreeView({ oldLayout: true, project: null, uncommitted: true, notPushed: 2 }),
    );
    expect(old.map((fact) => fact.value)).toEqual([
      'Not a project of yours',
      'fix/PAY-123',
      'Changes not committed · 2 commits not pushed',
      '2 hours ago',
      'Old layout',
    ]);
  });

  test('Given the worktree chosen, when the pane says whether it is safe to delete, then a session keeping it first, else what Delete loses', () => {
    expect(worktreeSafetyOf(worktreeView({ inUse: true, uncommitted: true }))).toEqual({
      key: 'worktrees.detail.inUse',
    });
    expect(worktreeSafetyOf(worktreeView({ uncommitted: true }))).toEqual({
      key: 'worktrees.confirm.uncommitted',
    });
    expect(worktreeSafetyOf(worktreeView())).toEqual({ key: 'worktrees.confirm.safe' });
  });
});

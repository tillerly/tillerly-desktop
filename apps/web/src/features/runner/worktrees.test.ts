import { describe, expect, test } from 'vitest';
import { worktreesView, worktreeView } from '@/mocks/fixtures/runner';
import {
  awaitedOf,
  emptyOf,
  isRemovalSilent,
  isRemoving,
  removalFailureOf,
  shownFailureOf,
  worktreeLossOf,
  worktreesNoteOf,
  worktreeStateOf,
} from './worktrees';

// The worktrees of the member's Runner (D84): a worktree's state and why it was not read, what a
// deletion loses, one deletion spinning, a deletion's failure and silence, how often the page
// reads, a last failure not said while a listing is awaited, and the note.

const waiting = { answer: 'waiting' as const, failure: null };

describe("the worktrees of the member's Runner (D84)", () => {
  test('Given a worktree, when its state is said, then a session keeping it comes first, then whether git was read and why not, then its work not on the code host, else clean', () => {
    expect(worktreeStateOf(worktreeView({ inUse: true, uncommitted: true }))).toEqual([
      { key: 'worktrees.state.inUse' },
    ]);
    expect(
      worktreeStateOf(worktreeView({ uncommitted: null, notPushed: null, unread: 'session' })),
    ).toEqual([{ key: 'worktrees.state.busy' }]);
    expect(
      worktreeStateOf(worktreeView({ uncommitted: false, notPushed: null, unread: 'git' })),
    ).toEqual([{ key: 'worktrees.state.unread' }]);
    expect(
      worktreeStateOf(worktreeView({ uncommitted: null, notPushed: 0, unread: 'git' })),
    ).toEqual([{ key: 'worktrees.state.unread' }]);
    expect(worktreeStateOf(worktreeView({ uncommitted: true, notPushed: 2 }))).toEqual([
      { key: 'worktrees.state.uncommitted' },
      { key: 'worktrees.state.notPushed', count: 2 },
    ]);
    expect(worktreeStateOf(worktreeView())).toEqual([{ key: 'worktrees.state.clean' }]);
  });

  test('Given a worktree to delete, when the dialog says what is lost, then it names the work not on the code host, or that its state was not read; nothing when all of it is there — made again from its branch when it is on one', () => {
    expect(worktreeLossOf(worktreeView({ uncommitted: true, notPushed: 3 }))).toEqual({
      key: 'worktrees.confirm.both',
      count: 3,
    });
    expect(worktreeLossOf(worktreeView({ uncommitted: true })).key).toBe(
      'worktrees.confirm.uncommitted',
    );
    expect(worktreeLossOf(worktreeView({ notPushed: 1 }))).toEqual({
      key: 'worktrees.confirm.notPushed',
      count: 1,
    });
    expect(worktreeLossOf(worktreeView({ notPushed: null })).key).toBe('worktrees.confirm.unread');
    expect(worktreeLossOf(worktreeView({ uncommitted: null })).key).toBe(
      'worktrees.confirm.unread',
    );
    expect(worktreeLossOf(worktreeView()).key).toBe('worktrees.confirm.safe');
    expect(worktreeLossOf(worktreeView({ branch: null })).key).toBe(
      'worktrees.confirm.safeDetached',
    );
  });

  test('Given a deletion awaited, when the listing is drawn, then that worktree spins and no other; its failure is said on its row once the Runner answered, and that it did not answer when it did not', () => {
    const deleting = worktreeView({ removal: waiting });
    const other = worktreeView({ id: 'fedcba9876543210' });
    expect(isRemoving(deleting)).toBe(true);
    expect(isRemoving(other)).toBe(false);
    expect(
      removalFailureOf(worktreeView({ removal: { answer: 'waiting', failure: 'busy' } })),
    ).toBeNull();
    expect(removalFailureOf(worktreeView({ removal: { answer: 'none', failure: 'busy' } }))).toBe(
      'busy',
    );
    expect(isRemovalSilent(worktreeView({ removal: { answer: 'silent', failure: null } }))).toBe(
      true,
    );
    expect(isRemovalSilent(deleting)).toBe(false);
  });

  test('Given a listing or a deletion awaited, when the page decides how often it reads, then it reads often until neither is', () => {
    expect(awaitedOf(worktreesView([worktreeView({ removal: waiting })]))).toBe('waiting');
    expect(awaitedOf(worktreesView([worktreeView()], { answer: 'waiting' }))).toBe('waiting');
    expect(awaitedOf(worktreesView([worktreeView()]))).toBe('none');
    expect(awaitedOf(undefined)).toBe('none');
  });

  test('Given a listing awaited, when its last failure would be said, then it is not: it would read as the answer', () => {
    expect(
      shownFailureOf(worktreesView([], { answer: 'waiting', failure: 'disk gone' })),
    ).toBeNull();
    expect(shownFailureOf(worktreesView([], { answer: 'none', failure: 'disk gone' }))).toBe(
      'disk gone',
    );
  });

  test('Given the Runner, when the note is chosen, then it says why it cannot list, else that it did not answer — not that an offline Runner shows what it listed when it never did; and an empty table whether it ever listed', () => {
    const listed = worktreesView();
    const never = worktreesView([], { listedAt: null });
    expect(worktreesNoteOf('offline', listed)).toBe('worktrees.runner.offline');
    expect(worktreesNoteOf('offline', never)).toBeNull();
    expect(worktreesNoteOf('connecting', never)).toBe('worktrees.runner.connecting');
    expect(worktreesNoteOf('connecting', listed)).toBe('worktrees.runner.connectingListed');
    expect(worktreesNoteOf('none', never)).toBe('worktrees.runner.none');
    expect(worktreesNoteOf('online', worktreesView([worktreeView()], { answer: 'silent' }))).toBe(
      'worktrees.runner.silent',
    );
    expect(
      worktreesNoteOf('online', worktreesView([worktreeView()], { answer: 'waiting' })),
    ).toBeNull();
    expect(emptyOf(never)).toBe('worktrees.empty.notListed');
    expect(emptyOf(worktreesView([]))).toBe('worktrees.empty.none');
  });
});

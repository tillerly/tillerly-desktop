import type { WorktreeUnread } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import type { ParseKeys } from 'i18next';
import { i18n } from '@/lib/i18n/i18n';
import { answerOf, type RunnerReach, type RunnerSilence, silenceOf } from '@/features/my-runner';
import { itemsWhen } from '@/lib/optional';
import type { WorktreesView, WorktreeView } from '@tillerly/contracts/worktrees/worktrees.types';

type RunnerKey = ParseKeys<'runner'>;

// What the worktrees of the member's Runner read on Settings › Runner (D84): a worktree's state and
// what its deletion loses, its deletion awaited or failed, the Runner's last listing failed or not
// answered, the note under the list and the empty table.
//
// A phrase of the bundle, with the count it says.
export interface WorktreePhrase {
  key: RunnerKey;
  count?: number;
}

// Why a worktree's git state was not read, in its words.
const UNREAD: Record<WorktreeUnread, RunnerKey> = {
  session: 'worktrees.state.busy',
  git: 'worktrees.state.unread',
};

// What of its work is not on the code host: its changes not committed, its commits not pushed.
const notOnCodeHostOf = (uncommitted: boolean, notPushed: number): WorktreePhrase[] =>
  itemsWhen<WorktreePhrase>(uncommitted, [{ key: 'worktrees.state.uncommitted' }]).concat(
    itemsWhen<WorktreePhrase>(notPushed > 0, [
      { key: 'worktrees.state.notPushed', count: notPushed },
    ]),
  );

// What a worktree's state reads (D84): a session that keeps it first — it cannot be
// deleted —; then whether git was read, and why not; then what of its work is not on the code host,
// else clean.
export const worktreeStateOf = ({
  inUse,
  unread,
  uncommitted,
  notPushed,
}: WorktreeView): WorktreePhrase[] => {
  if (inUse) {
    return [{ key: 'worktrees.state.inUse' }];
  }
  if (uncommitted === null || notPushed === null) {
    return [{ key: UNREAD[unread ?? 'git'] }];
  }
  const phrases = notOnCodeHostOf(uncommitted, notPushed);
  return phrases.length > 0 ? phrases : [{ key: 'worktrees.state.clean' }];
};

// What the alert dialog of Delete says is lost: the work git found not on the code host, or that it
// could not tell; nothing, when its work is on the code host — made again from its branch, when it
// is on one.
export const worktreeLossOf = ({
  uncommitted,
  notPushed,
  branch,
}: WorktreeView): WorktreePhrase => {
  if (uncommitted === null || notPushed === null) {
    return { key: 'worktrees.confirm.unread' };
  }
  if (uncommitted && notPushed > 0) {
    return { key: 'worktrees.confirm.both', count: notPushed };
  }
  if (uncommitted) {
    return { key: 'worktrees.confirm.uncommitted' };
  }
  if (notPushed > 0) {
    return { key: 'worktrees.confirm.notPushed', count: notPushed };
  }
  return branch === null
    ? { key: 'worktrees.confirm.safeDetached' }
    : { key: 'worktrees.confirm.safe' };
};

// Whether a worktree's deletion is awaited from the Runner: its Delete spins.
export const isRemoving = ({ removal }: WorktreeView): boolean => removal?.answer === 'waiting';

// Why the Runner failed what it was last asked is said once it answered: while an ask is awaited, it
// would read as the answer to it.
const FAILURE_SHOWN: Record<RunnerAnswer, boolean> = { none: true, waiting: false, silent: false };

// Why the Runner's last listing failed, under the table.
export const shownFailureOf = ({ answer, failure }: WorktreesView): string | null =>
  FAILURE_SHOWN[answer] ? failure : null;

// Why the Runner did not delete a worktree, in its words, on its row.
export const removalFailureOf = ({ removal }: WorktreeView): string | null =>
  removal && FAILURE_SHOWN[removal.answer] ? removal.failure : null;

// That the Runner did not answer a worktree's deletion, on its row.
export const isRemovalSilent = ({ removal }: WorktreeView): boolean => removal?.answer === 'silent';

// Whether anything asked of the Runner is awaited — the listing, or a deletion —: the page reads the
// worktrees again often until nothing is.
export const awaitedOf = (view: WorktreesView | undefined): RunnerAnswer =>
  view?.worktrees.some(isRemoving) ? 'waiting' : answerOf(view);

// A note under the worktrees, or none.
export type WorktreesNote = Extract<RunnerKey, `worktrees.runner.${string}`> | null;

// Why the Runner does not list its worktrees now, by whether it ever did: an offline Runner that never
// listed them is said by the empty table already; one connecting that listed them shows them as
// listed, never "it lists them once online" under the list.
const RUNNER_NOTE: Record<RunnerSilence, (listed: boolean) => WorktreesNote> = {
  connecting: (listed) =>
    listed ? 'worktrees.runner.connectingListed' : 'worktrees.runner.connecting',
  offline: (listed) => (listed ? 'worktrees.runner.offline' : null),
  none: () => 'worktrees.runner.none',
  silent: () => 'worktrees.runner.silent',
};

// Why the Runner does not list its worktrees now — it cannot be asked —, else that it did not answer.
export const worktreesNoteOf = (
  reach: RunnerReach,
  { answer, listedAt }: Pick<WorktreesView, 'answer' | 'listedAt'>,
): WorktreesNote => {
  const silence = silenceOf(reach, answer);
  return silence === null ? null : RUNNER_NOTE[silence](listedAt !== null);
};

// The empty table: never listed (the API started since, or the Runner has not said hello), or none.
export const emptyOf = ({ listedAt }: WorktreesView): RunnerKey =>
  listedAt === null ? 'worktrees.empty.notListed' : 'worktrees.empty.none';

// A worktree's branch; none said for a detached one, or one git was not run in.
export const branchOf = ({ branch }: WorktreeView): string => branch ?? i18n.t('ui:none');

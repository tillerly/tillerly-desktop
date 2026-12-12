import type { WorktreeView } from '@tillerly/contracts/worktrees/worktrees.types';
import { relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import { itemsWhen } from '@/lib/optional';
import type { FactRow } from '@tillerly/ui/molecules/FactRows';
import {
  branchOf,
  isRemoving,
  type WorktreePhrase,
  worktreeLossOf,
  worktreeStateOf,
} from './worktrees';

// A worktree as Settings › Runner shows it: its state in one word on its row, where it is from its
// repository's folder of tickets on, and in its detail pane its facts and whether it is safe to
// delete.
//
// A worktree's state in one word, on its row of Settings › Runner: its deletion awaited, a
// session keeping it, git not read, work not on the code host, else clean.
export type WorktreeSummary = 'removing' | 'inUse' | 'unread' | 'changed' | 'clean';

const isUnread = ({ uncommitted, notPushed }: WorktreeView): boolean =>
  uncommitted === null || notPushed === null;

const isChanged = ({ uncommitted, notPushed }: WorktreeView): boolean =>
  uncommitted === true || (notPushed ?? 0) > 0;

// The first that holds.
const SUMMARIES: readonly {
  holds: (worktree: WorktreeView) => boolean;
  summary: WorktreeSummary;
}[] = [
  { holds: isRemoving, summary: 'removing' },
  { holds: ({ inUse }) => inUse, summary: 'inUse' },
  { holds: isUnread, summary: 'unread' },
  { holds: isChanged, summary: 'changed' },
];

export const worktreeSummaryOf = (worktree: WorktreeView): WorktreeSummary =>
  SUMMARIES.find((rule) => rule.holds(worktree))?.summary ?? 'clean';

// Where a worktree is, from its repository's folder of tickets on (checkout.tickets/slot-1/PAY-123):
// the rest of its path is the member's folder, the same for every row. Its last folder alone when no
// folder of its path is its repository's.
export const placeOf = ({
  path,
  repository,
}: Pick<WorktreeView, 'path' | 'repository'>): string => {
  const folders = path.split('/');
  const from = folders.findIndex((folder) => folder.startsWith(`${repository}.`));
  return folders.slice(from === -1 ? -1 : from).join('/');
};

// Its project, or that it is of no project of the member's.
const projectOf = ({ project }: WorktreeView): string =>
  project?.name ?? i18n.t('runner:worktrees.noProject');

// Its git state, every phrase of it.
const stateOf = (worktree: WorktreeView): string =>
  worktreeStateOf(worktree)
    .map((phrase) => i18n.t(phrase.key, { count: phrase.count, ns: 'runner' }))
    .join(' · ');

// A worktree of a layout before the slots' folders says so.
const layoutOf = ({ oldLayout }: WorktreeView): FactRow[] =>
  itemsWhen<FactRow>(oldLayout, [
    {
      label: i18n.t('runner:worktrees.detail.layout'),
      value: i18n.t('runner:worktrees.oldLayout'),
    },
  ]);

// The facts of the worktree chosen, in the detail pane: its project, branch, git state and
// last commit.
export const worktreeFactsOf = (worktree: WorktreeView): FactRow[] => {
  const always: FactRow[] = [
    { label: i18n.t('runner:worktrees.detail.project'), value: projectOf(worktree) },
    { label: i18n.t('runner:worktrees.detail.branch'), value: branchOf(worktree), mono: true },
    { label: i18n.t('runner:worktrees.detail.state'), value: stateOf(worktree), wraps: true },
    { label: i18n.t('runner:worktrees.detail.changed'), value: relative(worktree.changedAt) },
  ];
  return always.concat(layoutOf(worktree));
};

// Whether it is safe to delete, said under its facts: a session keeps it, else what its deletion
// loses — the words of Delete's dialog.
export const worktreeSafetyOf = (worktree: WorktreeView): WorktreePhrase =>
  worktree.inUse ? { key: 'worktrees.detail.inUse' } : worktreeLossOf(worktree);

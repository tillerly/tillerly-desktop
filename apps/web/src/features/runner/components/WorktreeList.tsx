import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { relative } from '@tillerly/ui/lib/format/format';
import { FieldError } from '@tillerly/ui/atoms/field';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Async, type QueryState } from '@tillerly/ui/organisms/Async';
import { answerOf, isAwaiting, RUNNER_ASKABLE, type RunnerReach } from '@/features/my-runner';
import { useRefreshWorktrees } from '../queries';
import { emptyOf, shownFailureOf, worktreesNoteOf } from '../worktrees';
import { WorktreeRow } from './WorktreeRow';
import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

interface WorktreeRowsProps {
  view: WorktreesView;
  selectedId: string | null;
  onChoose: () => void;
}

// One row per worktree, the last changed first; what an empty listing says.
const WorktreeRows = ({ view, selectedId, onChoose }: WorktreeRowsProps) => {
  const { t } = useTranslation('runner');
  if (view.worktrees.length === 0) {
    return <EmptyState title={t(emptyOf(view))} />;
  }
  return (
    <ul className="flex flex-col border-t border-row-border pt-1">
      {view.worktrees.map((worktree) => (
        <WorktreeRow
          key={worktree.id}
          worktree={worktree}
          selected={worktree.id === selectedId}
          onChoose={onChoose}
        />
      ))}
    </ul>
  );
};

// When the Runner last listed them, and how many; why it cannot be asked now or did not answer, and
// why its last listing failed. The note's region is always there, so that a note that appears is
// announced.
const ListingNotes = ({ view, reach }: { view: WorktreesView; reach: RunnerReach }) => {
  const { t } = useTranslation('runner');
  const note = worktreesNoteOf(reach, view);
  return (
    <>
      <p className="px-3 text-xs text-text-3 empty:hidden">
        {view.listedAt &&
          t('worktrees.listed', { when: relative(view.listedAt), count: view.worktrees.length })}
      </p>
      <p role="status" className="px-3 text-xs text-text-3 empty:sr-only">
        {note && t(note)}
      </p>
      <FieldError className="px-3">{shownFailureOf(view)}</FieldError>
    </>
  );
};

interface WorktreeListProps {
  worktrees: QueryState<WorktreesView>;
  reach: RunnerReach;
  selectedId: string | null;
  onChoose: () => void;
}

// The worktrees of the member's Runner (D84), as it last listed them: Refresh asks it
// to list them again, and spins until it answered.
export const WorktreeList = ({ worktrees, reach, selectedId, onChoose }: WorktreeListProps) => {
  const { t } = useTranslation('runner');
  const id = useId();
  const refresh = useRefreshWorktrees();
  return (
    <section aria-labelledby={id} className="@container flex flex-col gap-1">
      <div className="flex items-center justify-between gap-4 px-3">
        <h2 id={id} className="text-xs text-text-3">
          {t('worktrees.title')}
        </h2>
        <BusyButton
          variant="outline"
          size="sm"
          busy={isAwaiting(refresh.isPending, answerOf(worktrees.data))}
          disabled={!RUNNER_ASKABLE[reach]}
          onClick={() => refresh.mutate(undefined)}
        >
          {t('worktrees.refresh')}
        </BusyButton>
      </div>
      <Async query={worktrees}>
        {(view) => (
          <>
            <WorktreeRows view={view} selectedId={selectedId} onChoose={onChoose} />
            <ListingNotes view={view} reach={reach} />
          </>
        )}
      </Async>
      <ErrorNotice error={refresh.error} />
    </section>
  );
};

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { builderTicketPath } from '@/lib/pages/paths/builder';
import { Button } from '@tillerly/ui/atoms/button';
import { FieldError } from '@tillerly/ui/atoms/field';
import { ConfirmButton } from '@tillerly/ui/molecules/ConfirmButton';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { RUNNER_ASKABLE, type RunnerReach } from '@/features/my-runner';
import { useRemoveWorktree } from '../queries';
import { worktreeFactsOf, worktreeSafetyOf } from '../worktree-detail';
import { isRemovalSilent, isRemoving, removalFailureOf, worktreeLossOf } from '../worktrees';
import type { WorktreeView } from '@tillerly/contracts/worktrees/worktrees.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Its Builder ticket, when one has its key.
const OpenTicket = ({ worktree }: { worktree: WorktreeView }) => {
  const { t } = useTranslation('runner');
  if (worktree.builderTicketId === null) {
    return null;
  }
  return (
    <Button variant="outline" asChild>
      <Link to={inShownTenant(builderTicketPath(worktree.builderTicketId))}>
        {t('worktrees.detail.open')}
      </Link>
    </Button>
  );
};

interface DeleteWorktreeProps {
  worktree: WorktreeView;
  // Whether the Runner can be asked now: offline, nothing is deleted.
  canAsk: boolean;
}

// Delete, asked first, saying what is lost; disabled while a session keeps it, while the Runner cannot
// be asked, and while its deletion is awaited. It says the API's refusal of it, and once the Runner
// answered, why it did not delete it, or that it did not answer.
const DeleteWorktree = ({ worktree, canAsk }: DeleteWorktreeProps) => {
  const { t } = useTranslation('runner');
  const remove = useRemoveWorktree();
  const loss = worktreeLossOf(worktree);
  const removing = isRemoving(worktree);
  return (
    <>
      <ConfirmButton
        variant="outline"
        destructive
        busy={remove.isPending || removing}
        disabled={worktree.inUse || !canAsk || removing}
        title={t('worktrees.confirm.title', { ticket: worktree.ticket })}
        description={t(loss.key, { count: loss.count })}
        confirmLabel={t('worktrees.confirm.delete')}
        onConfirm={() => remove.mutate(worktree.id)}
      >
        {t('worktrees.detail.delete')}
      </ConfirmButton>
      <ErrorNotice error={remove.error} />
      <FieldError>{removalFailureOf(worktree)}</FieldError>
      <FieldError>{isRemovalSilent(worktree) && t('worktrees.removalSilent')}</FieldError>
    </>
  );
};

interface WorktreeDetailProps {
  // The worktree chosen; none until one is.
  worktree: WorktreeView | null;
  reach: RunnerReach;
}

// The worktree chosen, in the detail pane: its ticket and path, its facts, whether it is safe
// to delete, Open the ticket and Delete the worktree.
export const WorktreeDetail = ({ worktree, reach }: WorktreeDetailProps) => {
  const { t } = useTranslation('runner');
  if (worktree === null) {
    return <EmptyState>{t('worktrees.detail.choose')}</EmptyState>;
  }
  const safety = worktreeSafetyOf(worktree);
  return (
    // A worktree whose session started or ended is another one to delete: the refusal of its last
    // Delete, which said a session kept it, is no longer true.
    <div key={`${worktree.id}:${worktree.inUse}`} className="flex flex-col gap-5 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs text-text-3">
          {t('worktrees.detail.heading', { ticket: worktree.ticket })}
        </p>
        <h2 className="font-mono text-sm break-all">{worktree.path}</h2>
      </header>
      <FactRows facts={worktreeFactsOf(worktree)} />
      <p className="text-sm text-text-2">{t(safety.key, { count: safety.count })}</p>
      <div className="flex flex-wrap items-start gap-2">
        <OpenTicket worktree={worktree} />
        <DeleteWorktree worktree={worktree} canAsk={RUNNER_ASKABLE[reach]} />
      </div>
    </div>
  );
};

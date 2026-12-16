import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { WORKTREE_SUMMARY } from '../labels';
import { worktreePath } from '@/lib/pages/paths/worktrees';
import { placeOf, worktreeSummaryOf } from '../worktree-detail';
import { branchOf } from '../worktrees';
import type { WorktreeView } from '@tillerly/contracts/worktrees/worktrees.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface WorktreeRowProps {
  worktree: WorktreeView;
  selected: boolean;
  // The row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// A worktree: where it is, its branch, its state in one word; a link that shows it in the
// detail pane, the one shown marked.
export const WorktreeRow = ({ worktree, selected, onChoose }: WorktreeRowProps) => {
  const { t } = useTranslation('worktrees');
  return (
    <li>
      <Link
        to={inShownTenant(worktreePath(worktree.id))}
        onClick={onChoose}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none @xl:grid-cols-[minmax(0,1fr)_12rem_6rem]',
          selected && SELECTED_ROW,
          selected && 'font-medium',
        )}
      >
        <span className="truncate font-mono text-xs">{placeOf(worktree)}</span>
        <span className="hidden truncate font-mono text-xs text-text-2 @xl:block">
          {branchOf(worktree)}
        </span>
        <span className="text-right">{t(WORKTREE_SUMMARY[worktreeSummaryOf(worktree)])}</span>
      </Link>
    </li>
  );
};

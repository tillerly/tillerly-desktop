import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { relative } from '@tillerly/ui/lib/format/format';
import { cn } from '@tillerly/ui/lib/utils';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { askerOf, titleOf } from '../human-action-ask';
import { workActionPath } from '@/lib/pages/paths/delivery';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface HumanActionRowProps {
  action: HumanActionView;
  selected: boolean;
  // The row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// One human action of Work's lists: its glyph, its title — the first line of its message —,
// the ticket and who asks, and how long ago; a link that shows it in the detail pane. A done one is
// struck through.
export const HumanActionRow = ({ action, selected, onChoose }: HumanActionRowProps) => {
  const { t } = useTranslation('delivery');
  const asker = askerOf(action);
  return (
    <li>
      <Link
        to={inShownTenant(workActionPath(action.id))}
        onClick={onChoose}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'flex items-start gap-3 rounded-md px-3 py-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          selected && SELECTED_ROW,
        )}
      >
        <span className="pt-1.5">
          <StatusGlyph state={action.done ? 'done' : 'needs-you'} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn('truncate text-sm', action.done && 'text-text-3 line-through')}>
            {titleOf(action)}
          </span>
          <span className="truncate text-xs text-text-3">
            <span className="font-mono">{action.ticketKey ?? action.projectName}</span>
            {t('separator')}
            {t(asker.label, { slot: asker.slot })}
          </span>
        </span>
        <span className="shrink-0 text-xs text-text-3">{relative(action.createdAt)}</span>
      </Link>
    </li>
  );
};

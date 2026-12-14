import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@tillerly/ui/lib/utils';
import { SELECTED_ROW } from '@tillerly/ui/molecules/selection';
import { builderStartOf } from '../builder-start';
import { builderStartTicketPath } from '@/lib/pages/paths/builder';
import { blockedLabelOf } from '../start-detail';
import { repositoryNameOf, sprintNameOf } from '../start-list';
import type {
  ProjectTicketView,
  SiteAccount,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

interface StartTicketRowProps {
  ticket: ProjectTicketView;
  accounts: readonly SiteAccount[];
  withSprints: boolean;
  selected: boolean;
  // The filters of the URL, kept when the ticket is chosen.
  search: string;
  // The row was chosen: on a narrow window, its detail opens as a sheet.
  onChoose: () => void;
}

// One ticket of Start Workflow: its key, its summary, its type, its repository and its sprint,
// a link that shows it in the detail pane. One that cannot start is dimmed, and says why in a few
// words. The type, the repository and the sprint give way first on a narrow pane. Its cells are the
// list's columns (a subgrid), so a long key widens the key's column for every row.
export const StartTicketRow = ({
  ticket,
  accounts,
  withSprints,
  selected,
  search,
  onChoose,
}: StartTicketRowProps) => {
  const { t } = useTranslation('builder');
  const blocked = blockedLabelOf(builderStartOf(ticket, accounts));
  return (
    <li className="col-span-full grid grid-cols-subgrid">
      <Link
        to={inShownTenant({ pathname: builderStartTicketPath(ticket.key), search })}
        onClick={onChoose}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'col-span-full grid grid-cols-subgrid items-baseline rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          selected && SELECTED_ROW,
          blocked !== null && 'text-text-3',
        )}
      >
        <span title={ticket.key} className="truncate font-mono text-xs text-text-3">
          {ticket.key}
        </span>
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate">{ticket.summary}</span>
          {blocked && <span className="shrink-0 text-xs">{t(blocked)}</span>}
        </span>
        <span className="hidden truncate text-text-2 @xl:block">{ticket.issueType}</span>
        <span className="hidden truncate text-text-2 @xl:block">{repositoryNameOf(ticket)}</span>
        <span className="hidden truncate text-right text-text-2 @xl:block">
          {sprintNameOf(ticket, withSprints)}
        </span>
      </Link>
    </li>
  );
};

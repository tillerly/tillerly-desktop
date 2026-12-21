import { SearchIcon } from 'lucide-react';
import { type ComponentType, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { Link } from 'react-router';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { Button } from '@tillerly/ui/atoms/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@tillerly/ui/atoms/input-group';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { hasNoSource, matchesOf, type StartMatches } from '../project-tickets';
import { clearedFilters, withSearch } from '../start-filter-params';
import { hasSprints } from '../start-filter-options';
import { START_PAGE_SIZE } from '../start-list';
import { useStartFilters } from '../use-start-filters';
import { StartNotices } from './StartNotices';
import { StartTicketRow } from './StartTicketRow';
import type {
  ProjectTicketsView,
  ProjectTicketView,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Load more, while rows are left to show.
const LoadMoreRows = ({ hidden, onMore }: { hidden: number; onMore: () => void }) => {
  const { t } = useTranslation(UI_NAMESPACE);
  if (hidden <= 0) {
    return null;
  }
  return (
    <div className="flex justify-center pt-2">
      <Button variant="outline" size="sm" onClick={onMore}>
        {t('loadMore')}
      </Button>
    </div>
  );
};

interface RowsProps {
  view: ProjectTicketsView;
  // Those the filters let through, in the list's order.
  visible: ProjectTicketView[];
  selectedKey: string | null;
  onChoose: () => void;
}

// The columns every row shares (a subgrid of each row): the key as wide as the longest — a key of
// GitLab's, acme/platform/shop#12, is read whole — up to 40% of the list, so a deep group's key on a
// narrow pane is cut rather than pushing the row out of it; the summary what is left, then the type,
// the repository and the sprint on a wide pane.
const START_TICKET_COLUMNS =
  'grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-4 @xl:grid-cols-[fit-content(40%)_minmax(0,1fr)_5rem_7rem_6rem]';

// The rows, 25 at first and 25 more at each Load more: they are read at once, so the button only
// shows more of them. A change of the filters starts again from 25 (its parent keys it).
const Rows = ({ view, visible, selectedKey, onChoose }: RowsProps) => {
  const { t } = useTranslation('builder');
  const { params } = useStartFilters();
  const [shown, setShown] = useState(START_PAGE_SIZE);
  const withSprints = hasSprints(view.tickets);
  return (
    <div className="@container flex flex-col gap-2">
      <ul aria-label={t('start.list')} className={START_TICKET_COLUMNS}>
        {visible.slice(0, shown).map((ticket) => (
          <StartTicketRow
            key={ticket.key}
            ticket={ticket}
            accounts={view.accounts}
            withSprints={withSprints}
            selected={ticket.key === selectedKey}
            search={params.toString()}
            onChoose={onChoose}
          />
        ))}
      </ul>
      <LoadMoreRows
        hidden={visible.length - shown}
        onMore={() => setShown((count) => count + START_PAGE_SIZE)}
      />
    </div>
  );
};

// Where the Tickets of a project are set.
const ToProjects = () => {
  const { t } = useTranslation('builder');
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={inShownTenant(PROJECTS_PATH)}>{t('panel.toProjects')}</Link>
    </Button>
  );
};

const ClearFilters = () => {
  const { t } = useTranslation('builder');
  const { params, refilter } = useStartFilters();
  return (
    <Button size="sm" variant="outline" onClick={() => refilter(clearedFilters(params))}>
      {t('panel.clear')}
    </Button>
  );
};

interface MatchesProps extends RowsProps {
  listed: ProjectTicketView[];
}

const NoneCanStart = () => {
  const { t } = useTranslation('builder');
  return <EmptyState>{t('panel.empty')}</EmptyState>;
};

const NoMatch = () => {
  const { t } = useTranslation('builder');
  return <EmptyState action={<ClearFilters />}>{t('panel.noMatch')}</EmptyState>;
};

const MatchedRows = ({ visible, view, selectedKey, onChoose }: MatchesProps) => {
  const { params } = useStartFilters();
  return (
    <Rows
      key={params.toString()}
      view={view}
      visible={visible}
      selectedKey={selectedKey}
      onChoose={onChoose}
    />
  );
};

const MATCHES: Record<StartMatches, ComponentType<MatchesProps>> = {
  unread: () => null,
  none: NoneCanStart,
  noMatch: NoMatch,
  rows: MatchedRows,
};

// What the filters let through (matchesOf): none read is said apart from none passing the filters,
// which offers to clear them, and only once every source was read.
const Matches = (props: MatchesProps) => {
  const Shown =
    MATCHES[
      matchesOf({ listed: props.listed.length, visible: props.visible.length, view: props.view })
    ];
  return (
    <Shown
      listed={props.listed}
      visible={props.visible}
      view={props.view}
      selectedKey={props.selectedKey}
      onChoose={props.onChoose}
    />
  );
};

const Search = () => {
  const { t } = useTranslation('builder');
  const { params, filters, refilter } = useStartFilters();
  return (
    <InputGroup>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        placeholder={t('start.search')}
        aria-label={t('start.search')}
        value={filters.search}
        onChange={(event) => refilter(withSearch(params, event.target.value))}
      />
    </InputGroup>
  );
};

// The main pane of Start Workflow: the search, what could not be read, the rows, and where
// they come from. Nothing is listed when no project says where its tickets are.
export const StartTicketList = (props: MatchesProps) => {
  const { t } = useTranslation('builder');
  if (hasNoSource(props.view)) {
    return <EmptyState action={<ToProjects />}>{t('panel.noSource')}</EmptyState>;
  }
  return (
    <div className="flex flex-col gap-4">
      <Search />
      <StartNotices view={props.view} />
      <Matches
        listed={props.listed}
        visible={props.visible}
        view={props.view}
        selectedKey={props.selectedKey}
        onChoose={props.onChoose}
      />
      <p className="px-3 text-xs text-text-3">{t('start.footnote')}</p>
    </div>
  );
};

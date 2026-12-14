import { PanelRightIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useMediaQuery } from '@/lib/layout/use-media-query';
import { Button } from '@tillerly/ui/atoms/button';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { Async } from '@tillerly/ui/organisms/Async';
import { DetailPanes, WIDE_PANES } from '@tillerly/ui/organisms/DetailPanes';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { Page } from '@tillerly/ui/templates/Page';
import { START_MODE, type StartMode } from './builder-start';
import { StartTicketDetail } from './components/StartTicketDetail';
import { StartTicketList } from './components/StartTicketList';
import { BUILDER_PATH, BUILDER_START_PATH, builderTicketPath } from '@/lib/pages/paths/builder';
import { hasSprints } from './start-filter-options';
import { chosenOf, listedOf, visibleOf } from './start-list';
import { useProjectTickets } from './queries';
import { useStartFilters } from './use-start-filters';
import type { BuilderTicketDetailView } from '@tillerly/contracts/builder/builder.types';
import type { ProjectTicketsView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The sizes the member gave Start Workflow's panes, kept in the browser (D143).
const PANES_ID = 'builder-start';

// The rows the list shows while the trackers are first read.
const SKELETON_ROWS = 8;

const ListSkeleton = () => (
  <div className="flex flex-col gap-2">
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <Skeleton key={index} className="h-8 w-full" />
    ))}
  </div>
);

// Builder / Start Workflow: the Builder a link back.
const Title = () => {
  const { t } = useTranslation('builder');
  return (
    <span className="flex items-baseline gap-2">
      <Link
        to={inShownTenant(BUILDER_PATH)}
        className="font-normal text-text-3 hover:text-foreground"
      >
        {t('start.page.builder')}
      </Link>
      <span aria-hidden className="font-normal text-text-3">
        /
      </span>
      <span>{t('start.page.title')}</span>
    </span>
  );
};

// How many tickets the filters let through, of all those listed, once read.
const Showing = ({ view }: { view: ProjectTicketsView | undefined }) => {
  const { t } = useTranslation('builder');
  const { filters } = useStartFilters();
  if (view === undefined) {
    return null;
  }
  const listed = listedOf(view);
  return (
    <span className="text-sm text-text-3 tabular-nums">
      {t('start.showing', { shown: visibleOf(listed, filters).length, count: listed.length })}
    </span>
  );
};

const DetailsButton = ({ onOpen }: { onOpen: () => void }) => {
  const { t } = useTranslation('builder');
  return (
    <Button variant="outline" size="sm" onClick={onOpen}>
      <PanelRightIcon />
      {t('start.detail.open')}
    </Button>
  );
};

// Start Workflow (/builder/start, /builder/start/:key, D138): the tickets of the member's
// projects in the main pane, filtered from the sidebar, the ticket chosen and its Start in the detail
// pane — a sheet on a narrow window. A ticket started leaves the list: the toast says so and opens
// it, and the page stays, nothing chosen, for the next one.
export const BuilderStartPage = ({ ticketKey }: { ticketKey: string | null }) => {
  const { t } = useTranslation('builder');
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_PANES);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const tickets = useProjectTickets();
  const { params, filters } = useStartFilters();
  const choose = () => setDetailsOpen(true);
  const started = (ticket: BuilderTicketDetailView, mode: StartMode) => {
    toast.success(t(START_MODE[mode].started, { key: ticket.key }), {
      action: {
        label: t('start.openTicket'),
        onClick: () => void navigate(inShownTenant(builderTicketPath(ticket.id))),
      },
    });
    setDetailsOpen(false);
    void navigate(inShownTenant({ pathname: BUILDER_START_PATH, search: params.toString() }));
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DetailPanes
        id={PANES_ID}
        wide={wide}
        label={t('start.detail.label')}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        detail={
          // A failed read is padded by PanesAsync; a ticket's own pane pads itself, its Start at its
          // foot.
          <div className="flex h-full flex-col overflow-y-auto">
            <PanesAsync query={tickets}>
              {(view) => (
                <StartTicketDetail
                  ticketKey={ticketKey}
                  ticket={chosenOf(listedOf(view), ticketKey)}
                  accounts={view.accounts}
                  withSprints={hasSprints(view.tickets)}
                  onStarted={started}
                />
              )}
            </PanesAsync>
          </div>
        }
        main={
          <div className="h-full overflow-y-auto">
            <Page
              title={<Title />}
              actions={
                <>
                  <Showing view={tickets.data} />
                  {!wide && <DetailsButton onOpen={choose} />}
                </>
              }
            >
              <Async query={tickets} loading={<ListSkeleton />}>
                {(view) => {
                  const listed = listedOf(view);
                  return (
                    <StartTicketList
                      view={view}
                      listed={listed}
                      visible={visibleOf(listed, filters)}
                      selectedKey={ticketKey}
                      onChoose={choose}
                    />
                  );
                }}
              </Async>
            </Page>
          </div>
        }
      />
    </div>
  );
};

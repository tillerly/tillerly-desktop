import { ArrowRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { TicketProgress, useBuilderTickets } from '@/features/builder';
import { BUILDER_PATH, BUILDER_START_PATH, builderTicketPath } from '@/lib/pages/paths/builder';
import { useIsMine } from '@/features/members';
import { cn } from '@tillerly/ui/lib/utils';
import { Button } from '@tillerly/ui/atoms/button';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { Async } from '@tillerly/ui/organisms/Async';
import { yourTicketsOf } from '../your-tickets';
import { TicketMenu } from './TicketMenu';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The columns every row shares: the key as wide as the longest, the summary what is left, where it
// is in its flow (from md on, else under the summary), and its menu.
const TICKET_COLUMNS =
  'grid grid-cols-[max-content_minmax(0,1fr)_2rem] gap-x-4 md:grid-cols-[max-content_minmax(0,1fr)_16rem_2rem]';

// The menu of the resolvers' ticket, once a resolver claimed it.
const RowMenu = ({ ticket }: { ticket: BuilderTicketView }) => {
  if (ticket.deliveryTicket === null) {
    return null;
  }
  return <TicketMenu id={ticket.deliveryTicket.id} ticketKey={ticket.key} />;
};

// One of the member's tickets: its key, its summary and where it is in its flow, a link to its
// page in the Builder; its menu beside it. Its cells are the list's columns (a subgrid), so a long key
// widens the key's column for every row, and a row with no menu keeps the others' columns.
const TicketRow = ({ ticket }: { ticket: BuilderTicketView }) => (
  <li className="col-span-full grid grid-cols-subgrid items-center">
    <Link
      to={inShownTenant(builderTicketPath(ticket.id))}
      className="col-span-2 grid grid-cols-subgrid items-center gap-y-1 rounded-md px-3 py-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:col-span-3"
    >
      <span className="font-mono text-xs whitespace-nowrap text-text-3">{ticket.key}</span>
      <span className="truncate text-sm">{ticket.summary}</span>
      <span className="col-start-2 md:col-start-auto">
        <TicketProgress ticket={ticket} />
      </span>
    </Link>
    <RowMenu ticket={ticket} />
  </li>
);

const NoTicket = () => {
  const { t } = useTranslation('delivery');
  return (
    <EmptyState>
      <span className="flex flex-col items-center gap-3">
        {t('tickets.empty')}
        <Button asChild size="sm" variant="outline">
          <Link to={inShownTenant(BUILDER_START_PATH)}>{t('tickets.startWorkflow')}</Link>
        </Button>
      </span>
    </EmptyState>
  );
};

// The Builder's active tickets, everyone's: the way to all of them.
const AllInTheBuilder = ({ list }: { list: BuilderTicketView[] | undefined }) => {
  const { t } = useTranslation('delivery');
  if (list === undefined) {
    return null;
  }
  return (
    <Link
      to={inShownTenant(BUILDER_PATH)}
      className={cn(linkClassName, 'inline-flex items-center gap-1 text-xs text-text-3')}
    >
      {t('tickets.all', { count: list.length })}
      <ArrowRightIcon className="size-3" />
    </Link>
  );
};

// The member's own active Builder tickets on Work, in the order of the Builder's groups —
// what needs them first —, each with its Steps; and the way to the Builder's.
export const YourTickets = () => {
  const { t } = useTranslation('delivery');
  const tickets = useBuilderTickets('active');
  const isMine = useIsMine();
  return (
    <section aria-labelledby="your-tickets" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4 px-3">
        <h2 id="your-tickets" className="text-xs font-medium text-text-3">
          {t('tickets.title')}
        </h2>
        <AllInTheBuilder list={tickets.data} />
      </div>
      <Async
        query={tickets}
        isEmpty={(list) => yourTicketsOf(list, isMine).length === 0}
        empty={<NoTicket />}
      >
        {(list) => (
          <ul className={TICKET_COLUMNS}>
            {yourTicketsOf(list, isMine).map((ticket) => (
              <TicketRow key={ticket.id} ticket={ticket} />
            ))}
          </ul>
        )}
      </Async>
    </section>
  );
};

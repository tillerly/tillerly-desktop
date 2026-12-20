import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useTicketUrlOf } from '@/features/workspace';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { ticketPlaceOf } from '../ticket-facts';
import { TicketMenu } from './TicketMenu';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

interface TicketHeaderProps {
  ticket: BuilderTicketView;
  // The button that opens the detail pane when it is a sheet; nothing when it is beside the page.
  details: ReactNode;
}

// The header of a Builder ticket's page, 52 px (design/dashboard/01-PRINCIPLES.md §1): its summary,
// its key — a link to it on its tracker, as wherever a ticket is read (D102) — and repository, and
// its menu.
export const TicketHeader = ({ ticket, details }: TicketHeaderProps) => {
  const { t } = useTranslation('builder');
  const ticketUrlOf = useTicketUrlOf();
  return (
    <header className="flex min-h-13 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b px-6 py-2">
      {/* At least a phrase wide: on a phone its key and its actions go under it. */}
      <h1 className="min-w-48 flex-1 truncate text-lg font-semibold tracking-tight">
        {ticket.summary}
      </h1>
      <span className="font-mono text-xs text-text-3">
        <ExternalLink href={ticketUrlOf({ projectId: ticket.projectId, key: ticket.key })}>
          {ticket.key}
        </ExternalLink>
        {t('separator')}
        {ticketPlaceOf(ticket)}
      </span>
      {details}
      <TicketMenu ticket={ticket} />
    </header>
  );
};

import type { ReactNode } from 'react';
import { ticketMetaOf } from '../ticket-facts';
import { TicketMenu } from './TicketMenu';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';

interface TicketHeaderProps {
  ticket: BuilderTicketView;
  // The button that opens the detail pane when it is a sheet; nothing when it is beside the page.
  details: ReactNode;
}

// The header of a Builder ticket's page, 52 px (design/dashboard/01-PRINCIPLES.md §1): its summary,
// its key and repository, and its menu.
export const TicketHeader = ({ ticket, details }: TicketHeaderProps) => (
  <header className="flex min-h-13 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b px-6 py-2">
    {/* At least a phrase wide: on a phone its key and its actions go under it. */}
    <h1 className="min-w-48 flex-1 truncate text-lg font-semibold tracking-tight">
      {ticket.summary}
    </h1>
    <span className="font-mono text-xs text-text-3">{ticketMetaOf(ticket)}</span>
    {details}
    <TicketMenu ticket={ticket} />
  </header>
);

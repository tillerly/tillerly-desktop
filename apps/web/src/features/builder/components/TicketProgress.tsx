import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { cn } from '@tillerly/ui/lib/utils';
import { RAIL_SEGMENT } from '../labels';
import { progressOf } from '../ticket-groups';

// Where a ticket is, on a row of another page (Work's Your tickets, D70): its seven Steps as a rail
// of the row's size, and the Step that waits for the member in its state. The words say what the
// rail shows, so the rail is hidden from assistive technology.
export const TicketProgress = ({ ticket }: { ticket: BuilderTicketView }) => (
  <span className="flex min-w-0 items-center gap-3">
    <span aria-hidden="true" className="grid w-20 shrink-0 grid-cols-7 gap-0.5">
      {ticket.steps.map((view) => (
        <span key={view.step} className={cn('h-1 rounded-full', RAIL_SEGMENT[view.state])} />
      ))}
    </span>
    <span className="truncate text-xs text-text-2">{progressOf(ticket)}</span>
  </span>
);

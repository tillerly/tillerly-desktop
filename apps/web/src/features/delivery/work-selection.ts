import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// What Work's detail pane shows: the human action chosen, and the summary of the ticket it is about
// when the Builder holds it.
//
// The human action Work's detail pane shows: the one in the URL among the open ones, or the
// done ones while they are shown; else the first open one — the next to act on once the one shown is
// done —; none while nothing waits for the member. A list not read (yet, or not shown) holds none.
export const selectedActionOf = ({
  id,
  open = [],
  done = [],
}: {
  id: string | null;
  open: readonly HumanActionView[] | undefined;
  done: readonly HumanActionView[] | undefined;
}): HumanActionView | null =>
  open.concat(done).find((action) => action.id === id) ?? open.at(0) ?? null;

// The ticket a human action is about, by its summary when the Builder holds it in the same project;
// none when it names no ticket, the Builder does not hold it, or its tickets are not read (yet): the
// summary only adds to the key, which is always shown.
export const ticketSummaryOf = (
  action: Pick<HumanActionView, 'ticketKey' | 'projectId'>,
  tickets: readonly BuilderTicketView[] | undefined,
): string | null =>
  tickets?.find(
    (ticket) => ticket.key === action.ticketKey && ticket.projectId === action.projectId,
  )?.summary ?? null;

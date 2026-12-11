import { inGroupOrder } from '@/features/builder';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

// Your tickets on Work: the member's own active Builder tickets, in the order of the
// Builder's groups — Needs you, Working, Waiting on others —, a colleague's left to the Builder.
export const yourTicketsOf = (
  list: BuilderTicketView[],
  isMine: (owner: OwnerView) => boolean,
): BuilderTicketView[] => inGroupOrder(list.filter((ticket) => isMine(ticket.owner)));

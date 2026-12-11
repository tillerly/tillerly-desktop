import type { Prisma } from '../../../generated/prisma/client';
import type {
  followedSelect,
  ticketListingSelect,
  ticketSelect,
  ticketSessionsSelect,
} from '../ticket.mapper';

export type TicketRow = Prisma.TicketGetPayload<{ select: typeof ticketSelect }>;

export type TicketListingRow = Prisma.TicketGetPayload<{ select: typeof ticketListingSelect }>;

export type TicketSessionsRow = Prisma.TicketGetPayload<{ select: typeof ticketSessionsSelect }>;

export type FollowedRow = Prisma.TicketGetPayload<{ select: typeof followedSelect }>;

// An organization a loop's GROUP BY found work in.
export type TicketTenantRow = Pick<Prisma.TicketGroupByOutputType, 'tenantId'>;

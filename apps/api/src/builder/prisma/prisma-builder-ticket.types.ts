import type { Prisma } from '../../generated/prisma/client';
import type {
  builderTicketMoveSelect,
  builderTicketRefSelect,
  builderTicketSelect,
} from '../builder-ticket.mapper';

export type BuilderTicketRow = Prisma.BuilderTicketGetPayload<{
  select: typeof builderTicketSelect;
}>;

export type BuilderTicketRefRow = Prisma.BuilderTicketGetPayload<{
  select: typeof builderTicketRefSelect;
}>;

export type BuilderTicketMoveRow = Prisma.BuilderTicketGetPayload<{
  select: typeof builderTicketMoveSelect;
}>;

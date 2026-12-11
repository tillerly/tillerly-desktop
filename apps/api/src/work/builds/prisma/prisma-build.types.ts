import type { Prisma } from '../../../generated/prisma/client';
import type { buildFollowedTicketSelect } from '../build.mapper';

export type BuildFollowedTicketRow = Prisma.TicketGetPayload<{
  select: typeof buildFollowedTicketSelect;
}>;

// An organization the build sync's GROUP BY found followed tickets in.
export type BuildTenantRow = Pick<Prisma.TicketGroupByOutputType, 'tenantId'>;

import type { Prisma } from '../../generated/prisma/client';
import type { connectorForUseSelect, connectorSelect } from '../connector.mapper';

export type ConnectorRow = Prisma.ConnectorGetPayload<{ select: typeof connectorSelect }>;

export type ConnectorForUseRow = Prisma.ConnectorGetPayload<{
  select: typeof connectorForUseSelect;
}>;

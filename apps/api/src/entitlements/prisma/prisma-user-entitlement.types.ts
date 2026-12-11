import type { Prisma } from '../../generated/prisma/client';
import type { entitlementSelect } from '../user-entitlement.mapper';

export type EntitlementRow = Prisma.UserEntitlementGetPayload<{ select: typeof entitlementSelect }>;

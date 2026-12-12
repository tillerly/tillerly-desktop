import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { ENTITLEMENT } from './entitlements.constants';
import type { Entitlement } from './entitlements.types';
import type { EntitlementRow } from './prisma/prisma-user-entitlement.types';

// A user's entitlements (D185) as the contract answers them, off their rows: the select every
// answer of a user's reads, their order, and the mapper that makes the list.
//
// The entitlement a row holds, read by every select that answers a user's — GET /api/me's too
// (meSelect).
export const entitlementSelect = { entitlement: true } satisfies Prisma.UserEntitlementSelect;

// Their order, the enum's (local, online): the same list in every answer.
export const ENTITLEMENTS_ORDER = {
  entitlement: 'asc',
} as const satisfies Prisma.UserEntitlementOrderByWithRelationInput;

// A row of user_entitlements as the contract says it: the generated enum never leaves.
@Injectable()
export class UserEntitlementMapper {
  toEntitlement(row: EntitlementRow): Entitlement {
    return ENTITLEMENT[row.entitlement];
  }

  toEntitlements(rows: readonly EntitlementRow[]): Entitlement[] {
    return rows.map((row) => this.toEntitlement(row));
  }
}

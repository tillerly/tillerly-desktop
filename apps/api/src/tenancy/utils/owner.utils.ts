import { Injectable } from '@nestjs/common';
import type { Owned, OwnedGroup, OwnedRow, OwnerRef } from '../tenancy.interface';

// The owner of a row named owner_id (tickets, plans, Builder tickets) as the code passes it on, and
// back: a run, a connector or a human action names it member_id, and takes an OwnerRef as it is.
@Injectable()
export class OwnerUtils {
  ownerOf({ tenantId, ownerId }: OwnedRow): OwnerRef {
    return { tenantId, memberId: ownerId };
  }

  columnsOf({ tenantId, memberId }: OwnerRef): OwnedRow {
    return { tenantId, ownerId: memberId };
  }

  // The items of each owner, in the order their owner first appears: what a loop reads with one
  // member's credential at a time (D31).
  byOwner<T extends Owned>(items: readonly T[]): OwnedGroup<T>[] {
    const groups = new Map<string, OwnedGroup<T>>();
    for (const item of items) {
      const group = groups.get(item.owner.memberId) ?? { owner: item.owner, items: [] };
      groups.set(item.owner.memberId, { ...group, items: [...group.items, item] });
    }
    return [...groups.values()];
  }
}

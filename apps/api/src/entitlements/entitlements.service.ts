import { Injectable } from '@nestjs/common';
import { ENTITLEMENT } from './entitlements.constants';
import type { Entitlement, EntitlementGiver } from './entitlements.types';
import { UserEntitlementRepository } from './user-entitlement.repository';

// A user's entitlements (D185): what each giver gives, and what a user holds. The first local
// sign-in gives `local`, and every other giver `online` — PostgreSQL holds the same pairs
// (user_entitlements_local_by_first_start).
@Injectable()
export class EntitlementsService {
  private readonly gives: Record<EntitlementGiver, Entitlement> = {
    migration: ENTITLEMENT.online,
    registration: ENTITLEMENT.online,
    invitation: ENTITLEMENT.online,
    development_seed: ENTITLEMENT.online,
    first_start: ENTITLEMENT.local,
  };

  constructor(private readonly entitlements: UserEntitlementRepository) {}

  // The entitlement the giver gives, to the user, now; held already, left as it was. Joins the
  // transaction open in the call, so that a user is never made without it.
  async give(userId: string, givenBy: EntitlementGiver): Promise<void> {
    await this.entitlements.give({ userId, entitlement: this.gives[givenBy], givenBy });
  }

  // What the user holds; none for a user who holds nothing, or no user.
  heldBy(userId: string): Promise<Entitlement[]> {
    return this.entitlements.heldBy(userId);
  }

  // The person of this machine, who holds `local`; null before the first local sign-in.
  localPerson(): Promise<string | null> {
    return this.entitlements.findLocalPerson();
  }
}

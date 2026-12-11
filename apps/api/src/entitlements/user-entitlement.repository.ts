import type { GivenEntitlement } from './entitlements.interface';
import type { Entitlement } from './entitlements.types';

// The users' entitlements (D185): user_entitlements, a row per user and entitlement.
export abstract class UserEntitlementRepository {
  // The entitlement given, now; one the user holds already is left as it was given — when, and by
  // what. Joins the transaction open in the call. A second user given `local` is refused by
  // user_entitlements_one_local_person: the caller's unit of work fails.
  abstract give(given: GivenEntitlement): Promise<void>;

  // The user's entitlements, in their enum's order; none for a user no row has.
  abstract heldBy(userId: string): Promise<Entitlement[]>;

  // The person of this machine: the one user who holds `local` (user_entitlements_one_local_person);
  // null before the first local sign-in, and on a hosted API.
  abstract findLocalPerson(): Promise<string | null>;
}

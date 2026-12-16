import { ENTITLEMENT } from '@tillerly/contracts/entitlements/entitlements.constants';
import type { Entitlement } from '@tillerly/contracts/entitlements/entitlements.types';
import type { MeView } from '@tillerly/contracts/members/members.types';

// What each entitlement opens of the dashboard (D185): the entries of the phase 2, each shown only
// to a person holding `online`, read from GET /api/me — the dashboard never knows where it runs,
// only what the person holds. Settings › Teams holds the organization's members and its
// invitations, so its entry opens them; the organization's settings are the phase 2's in an
// organization only — a person's own tenant's are theirs.
export type EntitledEntry =
  'teams' | 'organizationSettings' | 'changePassword' | 'signOut' | 'workIn' | 'pairMachines';

export const ENTRY_NEEDS: Readonly<Record<EntitledEntry, Entitlement>> = {
  teams: ENTITLEMENT.online,
  organizationSettings: ENTITLEMENT.online,
  // The person of a machine has no password.
  changePassword: ENTITLEMENT.online,
  // On a machine, the application signs the person in again at once: there is nothing to sign
  // out of.
  signOut: ENTITLEMENT.online,
  // One person, one tenant, on a machine (D185).
  workIn: ENTITLEMENT.online,
  // Pairing a machine by its code, and revoking it (D205): on the person's own machine Tillerly does it
  // by itself, and no other reaches its API, on 127.0.0.1.
  pairMachines: ENTITLEMENT.online,
};

// Whether what the person holds opens an entry.
export const opensEntry = (held: readonly Entitlement[], entry: EntitledEntry): boolean =>
  held.includes(ENTRY_NEEDS[entry]);

// What the person holds, once who they are is read: nothing before, so nothing is opened that the
// answer would take back.
export const heldBy = (me: MeView | undefined): readonly Entitlement[] => me?.entitlements ?? [];

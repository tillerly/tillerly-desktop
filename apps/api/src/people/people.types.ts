import type { EntitlementGiver } from '../entitlements/entitlements.types';

// Who gives a person made with an email and a password their entitlement (D185, D199): a
// registration, or an invitation's join. The first local sign-in and the development seed have a
// way of their own.
export type PersonGiver = Extract<EntitlementGiver, 'registration' | 'invitation'>;

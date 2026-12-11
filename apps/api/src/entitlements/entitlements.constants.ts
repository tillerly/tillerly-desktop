import { entitlementGiverSchema, entitlementSchema } from './entitlements.validators';

// The two entitlements by name, so that a write states the one it gives without a literal (D185).
export const ENTITLEMENT = entitlementSchema.enum;

// What gives an entitlement, by name.
export const ENTITLEMENT_GIVER = entitlementGiverSchema.enum;

// The metadata of a route of the phase 2 (@Online()).
export const ONLINE_ROUTE = 'entitlements:online';

// The refusal of a route of the phase 2 to a user without `online`: the dashboard reads it.
export const ONLINE_ENTITLEMENT_REQUIRED = 'ONLINE_ENTITLEMENT_REQUIRED';

// The refusal of a route of the phase 2 with no user yet — a registration, a password reset, a sign-in
// with a password — by an API that has a local secret: the dashboard reads it.
export const ONLINE_INSTANCE_REQUIRED = 'ONLINE_INSTANCE_REQUIRED';

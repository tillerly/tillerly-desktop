import type { z } from 'zod';
import type { entitlementGiverSchema, entitlementSchema } from './entitlements.validators';

export type Entitlement = z.infer<typeof entitlementSchema>;

export type EntitlementGiver = z.infer<typeof entitlementGiverSchema>;

// Who asks a route of the phase 2 (EntitlementGuard): a user signed in, or nobody yet — a registration,
// a password reset, a sign-in with a password.
export type OnlineCaller = 'user' | 'beforeSignIn';

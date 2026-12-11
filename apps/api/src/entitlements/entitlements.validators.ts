import { z } from 'zod';

// What a user may use of Tillerly (D185): `local`, Tillerly whole on their own machine, and
// `online`, the hosted service of the phase 2. GET /api/me answers a user's.
export const entitlementSchema = z.enum(['local', 'online']);

// What gave a user an entitlement: the migration that brought them (`online` to every user there
// was), a registration and an invitation accepted (`online`), the first local sign-in (`local`), the
// development seed's developer (`online`).
export const entitlementGiverSchema = z.enum([
  'migration',
  'registration',
  'invitation',
  'first_start',
  'development_seed',
]);

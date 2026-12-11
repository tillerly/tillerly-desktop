import { tenantKindSchema } from './tenants.validators';

// The two kinds by name, so that a write states the kind it makes without a literal (D174).
export const TENANT_KIND = tenantKindSchema.enum;

// The refusal of a tenant in the URL that is not the user's (TenantNotFound).
export const TENANT_NOT_FOUND = 'TENANT_NOT_FOUND';

// The route parameter that names the tenant a request acts in.
export const TENANT_ROUTE_PARAM = 'tenantId';

// Where a route of the work is: /api/tenants/:tenantId/<path>, and nowhere else (D174).
export const TENANT_ROUTE_PREFIX = `tenants/:${TENANT_ROUTE_PARAM}`;

// The routes, under /api, outside a tenant that the dashboard calls — the person's own, which read no
// member (D174): a user's own (their profile, their password), their Runner (D175) and the Runner's
// own, signing in — with a password, or with no password on a person's machine (D185) —, a password
// link, an invitation's link, a registration, a reset, the health. A path is one of them when it is
// one of these or under one. The dashboard sends every other request under the tenant it shows. The
// platform's routes are outside a tenant too, but are never published: ROUTES_OUTSIDE_A_TENANT
// (tenants-internal.constants.ts) adds them, for the isolation suite's inventory.
export const ROUTES_OF_THE_PERSON: readonly string[] = [
  '/me',
  '/runners',
  '/runner',
  '/sign-in',
  '/sign-ins/local',
  '/password-links',
  '/invitations/lookup',
  '/invitations/join',
  '/invitations/accept',
  '/registrations',
  '/password-resets',
  '/health',
];

// The dashboard's pages of a tenant: /t/<tenantId>/<page>. A link the API writes into a
// tenant's page — a notification's — starts with it.
export const DASHBOARD_TENANT_PREFIX = '/t';

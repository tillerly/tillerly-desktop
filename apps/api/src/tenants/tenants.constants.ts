import { tenantKindSchema } from './tenants.validators';

// The two kinds by name, so that a write states the kind it makes without a literal (D174).
export const TENANT_KIND = tenantKindSchema.enum;

// The refusal of a tenant in the URL that is not the user's (TenantNotFound).
export const TENANT_NOT_FOUND = 'TENANT_NOT_FOUND';

// The route parameter that names the tenant a request acts in.
export const TENANT_ROUTE_PARAM = 'tenantId';

// Where a route of the work is beside its route of before: /api/tenants/:tenantId/<path>. The
// route of before acts in the person's organization while a version of the dashboard reads it
// (D173).
export const TENANT_ROUTE_PREFIX = `tenants/:${TENANT_ROUTE_PARAM}`;

// The routes, under /api, that have no twin in a tenant and that the dashboard calls: a
// user's own (their profile, their password), their Runner (D175) and the Runner's own, signing
// in — with a password, or with no password on a person's machine (D185) —, a password link, an invitation's link, a registration, a reset, the health. A path is one of
// them when it is one of these or under one. The dashboard sends every other request through the
// tenant it shows. The platform's routes have no twin either, but are never published:
// ROUTES_WITH_NO_TWIN (tenants-internal.constants.ts) adds them, for the isolation suite's inventory.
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

// The twins named apart from their routes of before: the member's own settings, their workspace,
// and the tenant's settings. Every other twin is its route of before under the tenant.
export const NAMED_APART_IN_A_TENANT: Readonly<Record<string, string>> = {
  '/settings': '/workspace',
  '/organization/settings': '/settings',
};

// The dashboard's pages of a tenant: /t/<tenantId>/<page>. A link the API writes into a
// tenant's page — a notification's — starts with it.
export const DASHBOARD_TENANT_PREFIX = '/t';

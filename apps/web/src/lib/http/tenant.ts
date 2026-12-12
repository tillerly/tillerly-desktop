import { ROUTES_OF_THE_PERSON } from '@tillerly/contracts/tenants/tenants.constants';

// The tenant the dashboard shows (D174): the one its URL names, /t/:tenantId, set by the
// tenant's frame before its pages render (TenantFrame, app/shell/AppShell.tsx), and null outside every
// tenant (the sign-in, a registration, an invitation's link). Every request and every key of a read
// in a tenant reads it, so a page never says in which tenant it acts.
const shown: { tenantId: string | null } = { tenantId: null };

// The tenant the dashboard shows (D174), set by the tenant's frame (`showTenant`) and read by every
// request (`shownTenant`), and the path a request is sent at in it: a route of the work under the
// tenant's mount, a route of the person's own as it is (`isOfThePerson`, `pathInTenant`,
// `requestPathOf`).
export const showTenant = (tenantId: string | null): void => {
  shown.tenantId = tenantId;
};

export const shownTenant = (): string | null => shown.tenantId;

// The query of a path, kept apart from its route.
const QUERY_START = '?';

const routeOf = (path: string): string => path.split(QUERY_START)[0] ?? path;

const isUnder = (route: string, of: string): boolean => route === of || route.startsWith(`${of}/`);

// Whether a request is the person's own, the same in every tenant: a route of the API outside every
// tenant, named once in its contract (ROUTES_OF_THE_PERSON).
export const isOfThePerson = (path: string): boolean =>
  ROUTES_OF_THE_PERSON.some((route) => isUnder(routeOf(path), route));

// The path a request is sent at in a tenant: a route of the work under the tenant's mount,
// /tenants/<id><path>, the only place the API serves it; the person's own as it is.
export const pathInTenant = (path: string, tenantId: string): string =>
  isOfThePerson(path) ? path : `/tenants/${encodeURIComponent(tenantId)}${path}`;

// The path a request of the dashboard is sent at: in the tenant shown, or as it is outside every
// tenant.
export const requestPathOf = (path: string): string => {
  const tenantId = shownTenant();
  return tenantId === null ? path : pathInTenant(path, tenantId);
};

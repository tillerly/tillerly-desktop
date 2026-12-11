import type { Path } from 'react-router';
import {
  DASHBOARD_TENANT_PREFIX,
  TENANT_ROUTE_PARAM,
} from '@tillerly/contracts/tenants/tenants.constants';
import { shownTenant } from '@/lib/http/tenant';
import type { TrailCrumb } from '@tillerly/ui/molecules/Trail';

// Every page of the frame is a tenant's (D174): /t/<tenantId>/<page>. A feature writes its
// paths as they were, /runs/<id>; a link reads them in the tenant shown (inShownTenant), a match in
// the tenant's route (inTenantRoute), and what a page is is read without its tenant (pagePathOf).
export const TENANT_ROUTE = `${DASHBOARD_TENANT_PREFIX}/:${TENANT_ROUTE_PARAM}`;

// A page in a tenant: its path under the tenant's.
export const tenantPathOf = (tenantId: string, path: string): string =>
  `${DASHBOARD_TENANT_PREFIX}/${encodeURIComponent(tenantId)}${path}`;

// A URL already in a tenant: under /t/.
const IN_A_TENANT = `${DASHBOARD_TENANT_PREFIX}/`;

const isPageOfTheFrame = (path: string): boolean =>
  path.startsWith('/') && !path.startsWith(IN_A_TENANT);

const pathInShownTenant = (path: string): string => {
  const tenantId = shownTenant();
  return tenantId !== null && isPageOfTheFrame(path) ? tenantPathOf(tenantId, path) : path;
};

const locationInShownTenant = (to: Partial<Path>): Partial<Path> =>
  to.pathname === undefined
    ? to
    : { pathname: pathInShownTenant(to.pathname), search: to.search, hash: to.hash };

// A link to a page of the frame, in the tenant shown: a path from the root moves under the tenant; a
// relative one (a search, a hash), one already in a tenant, and any link outside every tenant are
// kept.
export function inShownTenant(to: string): string;
export function inShownTenant(to: Partial<Path>): Partial<Path>;
export function inShownTenant(to: string | Partial<Path>): string | Partial<Path> {
  return typeof to === 'string' ? pathInShownTenant(to) : locationInShownTenant(to);
}

// The crumbs of a page's title in the tenant shown: the interface package's Trail renders their links
// itself, and knows no tenant (D178).
export const crumbsInShownTenant = (crumbs: readonly TrailCrumb[]): TrailCrumb[] =>
  crumbs.map((crumb) => ({
    label: crumb.label,
    to: crumb.to === null ? null : pathInShownTenant(crumb.to),
  }));

// A pattern of a page, matched under the tenant's route.
export const inTenantRoute = (pattern: string): string => `${TENANT_ROUTE}${pattern}`;

// A pattern of a page, matched where the frame shows it: under the tenant's route while a tenant is
// shown, as it is outside every tenant.
export const patternInShownTenant = (pattern: string): string =>
  shownTenant() === null ? pattern : inTenantRoute(pattern);

// The tenant's part of a URL: /t/<id>.
const TENANT_PART = new RegExp(`^${DASHBOARD_TENANT_PREFIX}/[^/]+`);

// The page a URL shows, its tenant left out: what the frame compares with its pages' paths.
export const pagePathOf = (pathname: string): string => pathname.replace(TENANT_PART, '') || '/';

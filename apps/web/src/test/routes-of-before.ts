import { NAMED_APART_IN_A_TENANT } from '@tillerly/contracts/tenants/tenants.constants';

// The unit tests' stand-ins speak the API's routes of before (/api/runs): a request the frame sends
// through a tenant's mount (/api/tenants/<id>/runs, D174) is read by them at its route of before. That
// a request goes through its tenant is lib/http/tenant.test.ts's to prove, and the end-to-end tests',
// against the API itself.
const TENANT_MOUNT = /^\/api\/tenants\/[^/?]+/;

const BEFORE_OF_TWIN: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(NAMED_APART_IN_A_TENANT).map(([before, twin]) => [twin, before]),
);

export const routeOfBefore = (path: string): string => {
  if (!TENANT_MOUNT.test(path)) {
    return path;
  }
  const inTenant = path.replace(TENANT_MOUNT, '');
  const [route = '', query = ''] = inTenant.split('?');
  const before = BEFORE_OF_TWIN[route] ?? route;
  return `/api${before}${query === '' ? '' : `?${query}`}`;
};

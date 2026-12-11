import { Controller } from '@nestjs/common';
import { TENANT_ROUTE_PREFIX } from './tenants.constants';

// A controller of the work, under the tenant it acts in (D174): `/api/tenants/:tenantId/<path>`, in
// the tenant the URL names, which the member guard holds the user a member of (TENANT_NOT_FOUND
// otherwise). A route of the work has no path without its tenant.
export const TenantController = (path: string): ClassDecorator =>
  Controller([TENANT_ROUTE_PREFIX, path].filter((part) => part !== '').join('/'));

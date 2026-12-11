import { Controller } from '@nestjs/common';
import { TENANT_ROUTE_PREFIX } from './tenants.constants';

// A controller of the work at its path of before and under the tenant it acts in:
// `/api/<path>`, in the person's organization while a version reads it (D173), and
// `/api/tenants/:tenantId/<inTenant>`, in the tenant the URL names, which the member guard holds the
// user a member of (TENANT_NOT_FOUND otherwise). Its path in a tenant is its path of before, but
// where it is named apart: the member's own settings at `workspace`, the tenant's at `settings`.
export const TenantController = (path: string, inTenant: string = path): ClassDecorator =>
  Controller([path, [TENANT_ROUTE_PREFIX, inTenant].filter((part) => part !== '').join('/')]);

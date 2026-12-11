import type { z } from 'zod';
import type { tenantKindSchema, tenantRouteParamsSchema } from './tenants.validators';

export type TenantKind = z.infer<typeof tenantKindSchema>;

export type TenantRouteParams = z.infer<typeof tenantRouteParamsSchema>;

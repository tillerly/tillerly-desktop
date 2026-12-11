import type { z } from 'zod';
import type { tenantKindSchema } from './tenants.validators';

export type TenantKind = z.infer<typeof tenantKindSchema>;

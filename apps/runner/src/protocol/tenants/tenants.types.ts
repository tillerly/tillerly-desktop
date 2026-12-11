import type { z } from 'zod';
import type { workTenantSchema } from './tenants.validators';

export type WorkTenant = z.infer<typeof workTenantSchema>;

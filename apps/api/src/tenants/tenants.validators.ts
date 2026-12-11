import { z } from 'zod';

// Whose a tenant is (D174): a person's own, or an organization's. Never on screen.
export const tenantKindSchema = z.enum(['personal', 'organization']);

// The tenant a route names, as the member guard reads it: none on a route outside a tenant, the
// person's own (D174).
export const tenantRouteParamsSchema = z.object({
  tenantId: z.string().min(1).max(128).optional(),
});

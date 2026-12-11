import { z } from 'zod';

// Whether the service and its database answer, as GET /api/health says it (D125).
export const serviceStatusSchema = z.enum(['ok', 'unavailable']);

// What GET /api/health answers (D125): its status, and nothing else — no version, no figure, nothing
// of an organization.
export const serviceHealthViewSchema = z.object({ status: serviceStatusSchema });

import { z } from 'zod';

// An organization's name (D114): trimmed, never empty; two organizations may share one.
export const organizationNameSchema = z.string().trim().min(1).max(100);

// A new organization, made by a super admin.
export const createOrganizationBodySchema = z.object({ name: organizationNameSchema });

// An organization as the platform sees it (D35): its name and when it was made.
export const organizationViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
});

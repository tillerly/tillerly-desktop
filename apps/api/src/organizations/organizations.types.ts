import type { z } from 'zod';
import type {
  createOrganizationBodySchema,
  organizationViewSchema,
} from './organizations.validators';

export type CreateOrganizationBody = z.infer<typeof createOrganizationBodySchema>;

export type OrganizationView = z.infer<typeof organizationViewSchema>;

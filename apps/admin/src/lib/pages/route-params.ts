import { z } from 'zod';
import { platformOrganizationIdParamSchema } from '@tillerly/contracts/platform/platform.validators';

// An organization of the control panel (D116), by the id its platform route names: parsed once here
// with the API's own param schema, so that a wrong URL answers "Page not found".
export const platformOrganizationRouteSchema = z.object({
  organizationId: platformOrganizationIdParamSchema,
});

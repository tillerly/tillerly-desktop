import { z } from 'zod';

export const publishItemSchema = z.enum(['epic', 'ticket', 'adr', 'domain_term']);

// Publish's body: whether the human agreed to leave out the ADRs and domain terms the Documentation
// of the plan has no page for — none of its repositories has one, or it names no ADRs' index or no
// domain model page. Without it, Publish refuses them (DOCUMENTATION_PAGE_NOT_SET).
export const publishPlanBodySchema = z.object({
  withoutDocumentation: z.boolean().default(false),
});

import { z } from 'zod';

export const alertLevelSchema = z.enum(['error', 'warning', 'info']);

// What the alert's row does itself, beside its link: end the person's pause (D204).
export const alertActionSchema = z.enum(['resume']);

export const alertSchema = z.object({
  level: alertLevelSchema,
  title: z.string(),
  message: z.string(),
  // The dashboard page where the human fixes it.
  link: z.string(),
  action: alertActionSchema.nullable(),
});

// The list GET /api/alerts answers.
export const alertsSchema = z.array(alertSchema);

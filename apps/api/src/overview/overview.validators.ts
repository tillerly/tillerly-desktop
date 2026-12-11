import { z } from 'zod';

export const alertLevelSchema = z.enum(['error', 'warning', 'info']);

export const alertSchema = z.object({
  level: alertLevelSchema,
  title: z.string(),
  message: z.string(),
  // The dashboard page where the human fixes it.
  link: z.string(),
});

// The list GET /api/alerts answers.
export const alertsSchema = z.array(alertSchema);

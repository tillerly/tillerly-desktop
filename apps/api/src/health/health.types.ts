import type { z } from 'zod';
import type { serviceHealthViewSchema, serviceStatusSchema } from './health.validators';

export type ServiceStatus = z.infer<typeof serviceStatusSchema>;

export type ServiceHealthView = z.infer<typeof serviceHealthViewSchema>;

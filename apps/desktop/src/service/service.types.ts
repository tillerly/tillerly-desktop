import type { z } from 'zod';
import type { serviceCommandSchema, serviceReportSchema } from './service.validators';

export type ServiceCommand = z.infer<typeof serviceCommandSchema>;
export type ServiceReport = z.infer<typeof serviceReportSchema>;

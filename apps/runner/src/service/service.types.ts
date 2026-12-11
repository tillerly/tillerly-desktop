import type { z } from 'zod';
import type {
  serviceArgumentsSchema,
  serviceCommandSchema,
  serviceReportSchema,
} from './service.validators';

export type ServiceCommand = z.infer<typeof serviceCommandSchema>;
export type ServiceArguments = z.infer<typeof serviceArgumentsSchema>;
export type ServiceReport = z.infer<typeof serviceReportSchema>;

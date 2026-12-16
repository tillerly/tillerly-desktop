import type { z } from 'zod';
import type {
  configListActionSchema,
  configListWordSchema,
  machineSettingsSchema,
} from './machine-settings.validators';

export type MachineSettings = z.infer<typeof machineSettingsSchema>;
export type ConfigListWord = z.infer<typeof configListWordSchema>;
export type ConfigListAction = z.infer<typeof configListActionSchema>;

import type { z } from 'zod';
import type {
  configArgumentsSchema,
  configListActionSchema,
  configListWordSchema,
  machineSettingsSchema,
} from './machine-settings.validators';

export type MachineSettings = z.infer<typeof machineSettingsSchema>;
export type ConfigListWord = z.infer<typeof configListWordSchema>;
export type ConfigListAction = z.infer<typeof configListActionSchema>;
export type ConfigArguments = z.infer<typeof configArgumentsSchema>;

// The settings' lists a command adds to or removes from.
export type MachineSettingsList = 'caches' | 'noRead' | 'variables' | 'linkAllow';

import type { z } from 'zod';
import type { configArgumentsSchema } from './machine-settings.validators';

export type ConfigArguments = z.infer<typeof configArgumentsSchema>;

// The settings' lists a command adds to or removes from.
export type MachineSettingsList = 'caches' | 'noRead' | 'variables' | 'linkAllow';

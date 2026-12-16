import { z } from 'zod';
import { CONFIG_COMMAND } from '../protocol/machine-settings/machine-settings.constants';

// A value given on the command line: never none.
export const configValueSchema = z.string().min(1);

// tillerly-runner config <word> [args…] [--unset] [--json], as main.ts reads it.
export const configArgumentsSchema = z.object({
  positionals: z.tuple([z.literal(CONFIG_COMMAND), z.string()]).rest(z.string()),
  unset: z.boolean().default(false),
  json: z.boolean().default(false),
});

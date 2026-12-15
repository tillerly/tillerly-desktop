import type { z } from 'zod';
import type { confirmationsFileSchema, policyArgumentsSchema } from './confirmations.validators';

export type ConfirmationsFile = z.infer<typeof confirmationsFileSchema>;
export type PolicyArguments = z.infer<typeof policyArgumentsSchema>;

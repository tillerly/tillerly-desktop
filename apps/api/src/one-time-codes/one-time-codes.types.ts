import type { z } from 'zod';
import type { oneTimeCodePurposeSchema } from './one-time-codes.validators';

export type OneTimeCodePurpose = z.infer<typeof oneTimeCodePurposeSchema>;

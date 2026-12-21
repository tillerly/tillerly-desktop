import { z } from 'zod';
import { ONE_TIME_CODE_DIGITS } from './one-time-codes.constants';

// What a code is for (D189).
export const oneTimeCodePurposeSchema = z.enum(['registration', 'password_reset']);

// A code of six digits, as a person types it.
export const oneTimeCodeSchema = z
  .string()
  .regex(new RegExp(`^\\d{${ONE_TIME_CODE_DIGITS}}$`), `the code's ${ONE_TIME_CODE_DIGITS} digits`);

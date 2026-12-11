import type { z } from 'zod';
import type {
  confirmationAnswerSchema,
  confirmationAskedSchema,
  confirmationLineSchema,
  confirmationsFileSchema,
  confirmedLineSchema,
  policyArgumentsSchema,
} from './confirmations.validators';

export type ConfirmationLine = z.infer<typeof confirmationLineSchema>;
export type ConfirmedLine = z.infer<typeof confirmedLineSchema>;
export type ConfirmationsFile = z.infer<typeof confirmationsFileSchema>;
export type ConfirmationAsked = z.infer<typeof confirmationAskedSchema>;
export type ConfirmationAnswer = z.infer<typeof confirmationAnswerSchema>;
export type PolicyArguments = z.infer<typeof policyArgumentsSchema>;

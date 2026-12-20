import type { z } from 'zod';
import type {
  confirmationAnswerSchema,
  confirmationAskedSchema,
  confirmationLineSchema,
  confirmationReasonSchema,
  confirmedLineSchema,
  runnerConnectionSchema,
  runnerCredentialsSchema,
  runnerPairingStatusSchema,
  runnerSessionStatusSchema,
  runnerStatusSchema,
} from './control.validators';

// What the Runner and its application say on the machine (D157, D160, D200).
export type RunnerCredentials = z.output<typeof runnerCredentialsSchema>;
export type ConfirmationLine = z.infer<typeof confirmationLineSchema>;
export type ConfirmedLine = z.infer<typeof confirmedLineSchema>;
export type ConfirmationAsked = z.infer<typeof confirmationAskedSchema>;
export type ConfirmationReason = z.infer<typeof confirmationReasonSchema>;
export type ConfirmationAnswer = z.infer<typeof confirmationAnswerSchema>;
export type RunnerConnection = z.infer<typeof runnerConnectionSchema>;
export type RunnerSessionStatus = z.infer<typeof runnerSessionStatusSchema>;
export type RunnerPairingStatus = z.infer<typeof runnerPairingStatusSchema>;
export type RunnerStatus = z.infer<typeof runnerStatusSchema>;

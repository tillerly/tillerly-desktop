import type { z } from 'zod';
import type {
  claimPairingBodySchema,
  pairingClaimAnswerSchema,
  pairingRequestAnswerSchema,
  requestPairingBodySchema,
} from './runners.validators';

export type RequestPairingBody = z.infer<typeof requestPairingBodySchema>;
export type PairingRequestAnswer = z.infer<typeof pairingRequestAnswerSchema>;
export type ClaimPairingBody = z.infer<typeof claimPairingBodySchema>;
export type PairingClaimAnswer = z.infer<typeof pairingClaimAnswerSchema>;

// What a member's Runner can be asked of its harnesses now: check them, or read the plan usage.
export type HarnessRequest = 'check' | 'usage';

import type { z } from 'zod';
import type {
  errorSignatureSchema,
  frameSignatureSchema,
  issueSignatureSchema,
} from './error-signatures.validators';

export type IssueSignature = z.infer<typeof issueSignatureSchema>;

export type FrameSignature = z.infer<typeof frameSignatureSchema>;

export type ErrorSignature = z.infer<typeof errorSignatureSchema>;

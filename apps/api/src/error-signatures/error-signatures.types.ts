import type { z } from 'zod';
import type { errorSignatureSchema } from './error-signatures.validators';

export type ErrorSignature = z.infer<typeof errorSignatureSchema>;

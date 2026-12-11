import { z } from 'zod';
import { SIGNATURE_PART_MAX_CHARS } from './error-signatures.constants';

// One part of a signature, trimmed: two spellings of one error differ in no blank.
const signaturePartSchema = z.string().trim().min(1).max(SIGNATURE_PART_MAX_CHARS);

// What tells one production error from another (D18, D107): the error tracker's issue, else the
// error's type and the frame of its stack trace — with no line number, which moves with every deploy.
export const issueSignatureSchema = z
  .object({
    issueId: signaturePartSchema.describe("The id of the error's issue in the error tracker"),
  })
  .strict();

export const frameSignatureSchema = z
  .object({
    errorType: signaturePartSchema.describe('The class or type of the error'),
    file: signaturePartSchema.describe(
      'The file of the top frame of the stack trace in this repository, relative to its root',
    ),
    function: signaturePartSchema.describe('The function or method of that frame'),
  })
  .strict();

export const errorSignatureSchema = z.union([issueSignatureSchema, frameSignatureSchema]);

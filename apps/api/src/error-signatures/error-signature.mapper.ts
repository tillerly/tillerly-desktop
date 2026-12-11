import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { SignatureClaimRecord } from './error-signatures.interface';
import type { SignatureClaimRow } from './prisma/prisma-error-signature.types';

// A claim as the tools read it back: who holds it, and its bug.
export const signatureClaimSelect = {
  runId: true,
  ticketKey: true,
} satisfies Prisma.ErrorSignatureClaimSelect;

@Injectable()
export class ErrorSignatureMapper {
  toRecord(row: SignatureClaimRow): SignatureClaimRecord {
    return { runId: row.runId, ticketKey: row.ticketKey };
  }
}

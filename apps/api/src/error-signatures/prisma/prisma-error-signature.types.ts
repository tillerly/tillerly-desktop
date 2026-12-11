import type { Prisma } from '../../generated/prisma/client';
import type { signatureClaimSelect } from '../error-signature.mapper';

export type SignatureClaimRow = Prisma.ErrorSignatureClaimGetPayload<{
  select: typeof signatureClaimSelect;
}>;

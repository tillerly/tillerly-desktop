import { Module } from '@nestjs/common';
import { ErrorSignatureMapper } from './error-signature.mapper';
import { ErrorSignatureRepository } from './error-signature.repository';
import { ErrorSignaturesService } from './error-signatures.service';
import { PrismaErrorSignatureRepository } from './prisma/prisma-error-signature.repository';
import { SignatureClaimUtils } from './utils/signature-claim.utils';

// The claims of the errors' signatures (D18, D107): a table of its own, which the triage's workflow
// tools write through ErrorSignaturesService.
@Module({
  providers: [
    ErrorSignaturesService,
    ErrorSignatureMapper,
    SignatureClaimUtils,
    { provide: ErrorSignatureRepository, useClass: PrismaErrorSignatureRepository },
  ],
  exports: [ErrorSignaturesService],
})
export class ErrorSignaturesModule {}

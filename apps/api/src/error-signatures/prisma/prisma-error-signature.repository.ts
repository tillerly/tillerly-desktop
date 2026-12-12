import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import { ErrorSignatureMapper, signatureClaimSelect } from '../error-signature.mapper';
import { ErrorSignatureRepository } from '../error-signature.repository';
import type {
  SignatureClaim,
  SignatureClaimRecord,
  SignatureCompletion,
} from '../error-signatures.interface';
import { claimKeyOf, takeOverWhere } from './prisma-error-signature.queries';

// The Prisma ErrorSignatureRepository (D107): a claim inserted, taken over on the unique's
// collision when `takeOverWhere` lets it, then read back as it stands; and its completion by the
// bug's key, on the run's own claim.
@Injectable()
export class PrismaErrorSignatureRepository extends ErrorSignatureRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: ErrorSignatureMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly optional: OptionalUtils,
  ) {
    super();
  }

  // Two statements, each guarded, as a ticket's reclaim: the insert of a new claim, refused by the
  // unique (organization, code host, repository, signature); then one conditional update of the claim there,
  // whose where is the rule. Whoever loses either race reads the claim held.
  async claim(claim: SignatureClaim): Promise<SignatureClaimRecord> {
    const { tenantId, codeHost, codeHostRepo, signature, runId } = claim;
    await this.prisma.errorSignatureClaim
      .create({
        data: { tenantId, codeHost, codeHostRepo, signature, runId },
        select: { id: true },
      })
      .catch((error: unknown) =>
        this.errors.isUniqueViolation(error) ? this.takeOver(claim) : Promise.reject(error),
      );
    const row = await this.prisma.errorSignatureClaim.findUniqueOrThrow({
      where: claimKeyOf(claim, signature),
      select: signatureClaimSelect,
    });
    return this.mapper.toRecord(row);
  }

  async complete({
    tenantId,
    codeHost,
    codeHostRepo,
    signature,
    runId,
    ticketKey,
  }: SignatureCompletion): Promise<number> {
    const { count } = await this.prisma.errorSignatureClaim.updateMany({
      where: {
        tenantId,
        codeHost,
        codeHostRepo,
        signature,
        runId,
        OR: [{ ticketKey: null }, { ticketKey }],
      },
      data: { ticketKey },
    });
    return count;
  }

  private async takeOver({
    tenantId,
    codeHost,
    codeHostRepo,
    signature,
    runId,
    supersedes,
  }: SignatureClaim): Promise<void> {
    await this.prisma.errorSignatureClaim.updateMany({
      where: {
        tenantId,
        codeHost,
        codeHostRepo,
        signature,
        OR: takeOverWhere(this.optional.listOf(supersedes)),
      },
      data: { runId, ticketKey: null, claimedAt: new Date() },
    });
  }
}

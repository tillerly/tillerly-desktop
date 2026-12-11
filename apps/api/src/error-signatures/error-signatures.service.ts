import { Injectable } from '@nestjs/common';
import { assertAffected } from '../common/assert';
import { ErrorSignatureRepository } from './error-signature.repository';
import { SignatureNotClaimed } from './error-signatures.errors';
import type { ClaimAsk, ClaimOutcome, CompletionAsk } from './error-signatures.interface';
import { SignatureClaimUtils } from './utils/signature-claim.utils';

// A triage claims an error before it files its bug, and the bug completes the claim (D18, D107): what
// the workflow tools of the triage ask. The rule — who may take a claim — is the repository's write.
@Injectable()
export class ErrorSignaturesService {
  constructor(
    private readonly claims: ErrorSignatureRepository,
    private readonly rules: SignatureClaimUtils,
  ) {}

  async claim({ signature, ...ask }: ClaimAsk): Promise<ClaimOutcome> {
    const claim = await this.claims.claim({ ...ask, signature: this.rules.keyOf(signature) });
    return this.rules.outcomeOf(claim, ask.runId);
  }

  async complete({ signature, ...ask }: CompletionAsk): Promise<void> {
    assertAffected(
      await this.claims.complete({ ...ask, signature: this.rules.keyOf(signature) }),
      () => new SignatureNotClaimed(),
    );
  }
}

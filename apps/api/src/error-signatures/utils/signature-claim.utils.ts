import { Injectable } from '@nestjs/common';
import type { ClaimOutcome, SignatureClaimRecord } from '../error-signatures.interface';
import type { ErrorSignature } from '../error-signatures.types';

// What a claim is keyed by, and what it answers the triage. The key is the API's, so that two
// sessions writing one error in two ways claim one signature (D107).
@Injectable()
export class SignatureClaimUtils {
  // issue:<id>, or frame:<type>|<file>|<function>, the file as a path of the repository.
  keyOf(signature: ErrorSignature): string {
    return 'issueId' in signature
      ? `issue:${signature.issueId}`
      : `frame:${signature.errorType}|${this.repositoryPathOf(signature.file)}|${signature.function}`;
  }

  // Claimed when the claim, as it stands after the write, is this run's and has no bug yet; else the
  // bug that tracks the error, or none while another triage holds it.
  outcomeOf(claim: SignatureClaimRecord, runId: string): ClaimOutcome {
    return {
      claimed: claim.runId === runId && claim.ticketKey === null,
      ticketKey: claim.ticketKey,
    };
  }

  // Forward slashes, and no leading ./ or /: src/a.ts, ./src/a.ts and /src/a.ts are one file.
  private repositoryPathOf(file: string): string {
    return file.replaceAll('\\', '/').replace(/^(\.?\/)+/, '');
  }
}

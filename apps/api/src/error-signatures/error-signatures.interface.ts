import type { ErrorSignature } from './error-signatures.types';

// The repository a triage reads the errors of: its organization and its project's repository on the
// code host. A signature is unique in it (D107), whichever member's project the triage ran on.
export interface ClaimScope {
  tenantId: string;
  // The code host of the repository, by its connector's key, and its slug there.
  codeHost: string;
  codeHostRepo: string;
}

// A triage's claim of an error, as its tool asks it: `supersedes` names the closed bug it replaces.
export interface ClaimAsk extends ClaimScope {
  runId: string;
  signature: ErrorSignature;
  supersedes: string | null;
}

// The bug a triage filed for the error it claimed.
export interface CompletionAsk extends ClaimScope {
  runId: string;
  signature: ErrorSignature;
  ticketKey: string;
}

// A claim as the repository writes it: the signature as its key (SignatureClaimUtils.keyOf).
export interface SignatureClaim extends ClaimScope {
  runId: string;
  signature: string;
  supersedes: string | null;
}

export interface SignatureCompletion extends ClaimScope {
  runId: string;
  signature: string;
  ticketKey: string;
}

// A claim as it stands: the triage that holds it (null once its run is gone), and its bug once
// reported.
export interface SignatureClaimRecord {
  runId: string | null;
  ticketKey: string | null;
}

// What claim_error_signature answers: claimed, or refused with the bug that tracks the error (null
// while another triage holds it and has filed none yet).
export interface ClaimOutcome {
  claimed: boolean;
  ticketKey: string | null;
}

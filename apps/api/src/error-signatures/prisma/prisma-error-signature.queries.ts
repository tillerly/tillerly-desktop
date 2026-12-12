import type { Prisma } from '../../generated/prisma/client';
import { ACTIVE_RUN_STATUSES } from '../../runs/runs.constants';
import type { ClaimScope } from '../error-signatures.interface';

// The pieces of the claims' queries (D107): a signature's claim by its unique key, and the claims a
// run may take over in the one write that does.
//
// The claim of one signature in its repository, by the unique (organization, code host, repository,
// signature).
export const claimKeyOf = (
  { tenantId, codeHost, codeHostRepo }: ClaimScope,
  signature: string,
): Prisma.ErrorSignatureClaimWhereUniqueInput => ({
  tenantId_codeHost_codeHostRepo_signature: {
    tenantId,
    codeHost,
    codeHostRepo,
    signature,
  },
});

// The claims a run may take over, in the one write that does (D107): one with no bug whose triage is
// gone or no longer queued or running (an orphan), and the one whose bug it supersedes — never
// another's held by a triage still at work. Its own claim, asked again, it holds already: the claim
// read after the write answers it (SignatureClaimUtils.outcomeOf).
export const takeOverWhere = (
  superseded: readonly string[],
): Prisma.ErrorSignatureClaimWhereInput[] => [
  { ticketKey: null, runId: null },
  { ticketKey: null, run: { is: { status: { notIn: [...ACTIVE_RUN_STATUSES] } } } },
  ...superseded.map((ticketKey) => ({ ticketKey })),
];

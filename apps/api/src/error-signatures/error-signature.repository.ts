import type {
  SignatureClaim,
  SignatureClaimRecord,
  SignatureCompletion,
} from './error-signatures.interface';

// The claims of the errors' signatures (D107), one per organization and repository, held by PostgreSQL.
export abstract class ErrorSignatureRepository {
  // Claims the signature for the run, and answers the claim as it stands after: the run's when it was
  // free, an orphan (no bug, its run gone or neither queued nor running) or the bug it supersedes; its
  // own when it held it already; another's otherwise.
  abstract claim(claim: SignatureClaim): Promise<SignatureClaimRecord>;

  // Writes the bug's key on the run's claim of the signature, again with the same key; answers how
  // many claims it wrote: none when the run does not hold it.
  abstract complete(completion: SignatureCompletion): Promise<number>;
}

import { ConflictError } from '../common/domain-error';

// A bug reported for a signature its triage does not hold: it must be claimed first (D107).
export class SignatureNotClaimed extends ConflictError {
  readonly code = 'SIGNATURE_NOT_CLAIMED';

  constructor() {
    super(
      'This session does not hold this signature: claim it with claim_error_signature, then report the bug again',
    );
  }
}

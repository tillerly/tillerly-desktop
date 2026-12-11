import { ConflictError, RejectedError } from '../common/domain-error';

// An admin deactivating themselves: another admin of the organization does it, so that no one is
// locked out by a slip.
export class DeactivateYourself extends RejectedError {
  readonly code = 'DEACTIVATE_YOURSELF';

  constructor() {
    super('You cannot deactivate yourself: another admin of the organization does it.');
  }
}

export class MemberAlreadyDeactivated extends ConflictError {
  readonly code = 'MEMBER_ALREADY_DEACTIVATED';

  constructor(name: string) {
    super(`${name} is already deactivated: an invitation of their email brings them back.`);
  }
}

// Live work of theirs, there when the dialog opened or come since: it is reassigned, finished
// or cancelled first.
export class MemberHasLiveWork extends ConflictError {
  readonly code = 'MEMBER_HAS_LIVE_WORK';

  constructor(name: string) {
    super(`${name} still has work in progress: reassign or finish it first.`);
  }
}

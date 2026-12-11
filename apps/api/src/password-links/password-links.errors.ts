import { NotFoundError, RejectedError } from '../common/domain-error';

// A token no open password link has: none, used already or past its 24 hours.
export class PasswordLinkNotOpen extends NotFoundError {
  readonly code = 'PASSWORD_LINK_NOT_OPEN';

  constructor() {
    super('This link has expired or was already used. Ask for a new one.');
  }
}

// An admin changes their own password giving the current one: a link of their own would skip it.
export class PasswordLinkForYourself extends RejectedError {
  readonly code = 'PASSWORD_LINK_FOR_YOURSELF';

  constructor() {
    super('Change your own password from the menu under your name.');
  }
}

// A deactivated member signs in no more: an invitation of their email brings them back first (D74).
export class PasswordLinkForDeactivated extends RejectedError {
  readonly code = 'PASSWORD_LINK_FOR_DEACTIVATED';

  constructor(name: string) {
    super(`${name} is deactivated: invite them again first.`);
  }
}

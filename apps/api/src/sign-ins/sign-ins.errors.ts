import { ForbiddenError, UnauthenticatedError } from '../common/domain-error';

// A super admin signs in to the control panel from a browser, never from Tillerly Desktop.
export class DesktopSignInRefused extends ForbiddenError {
  readonly code = 'DESKTOP_SIGN_IN_REFUSED';

  constructor() {
    super(
      'A super admin signs in to the control panel from a browser, never from Tillerly Desktop.',
    );
  }
}

// The same for an email with no user, a user with no password yet and a wrong password: a
// sign-in tells nobody who is a user.
export class SignInRefused extends UnauthenticatedError {
  readonly code = 'SIGN_IN_REFUSED';

  constructor() {
    super('Email or password is wrong.');
  }
}

// A change of password whose current one is wrong: counted as a sign-in's wrong password, since
// it can be guessed the same way.
export class CurrentPasswordWrong extends UnauthenticatedError {
  readonly code = 'CURRENT_PASSWORD_WRONG';

  constructor() {
    super('Your current password is wrong.');
  }
}

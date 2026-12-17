import { NotFoundError, RejectedError } from '../common/domain-error';
import type { RunnerEdition } from '../config/config.types';
import { SECRET_CONFIRMED_HOW } from './confirmations.constants';

// A command secret this machine did not confirm (D160): its session does not start, as one whose
// command failed.
export class CommandSecretNotConfirmed extends RejectedError {
  readonly code = 'COMMAND_SECRET_NOT_CONFIRMED';

  constructor(variable: string, command: string, edition: RunnerEdition) {
    super(
      `The command of $${variable} was not confirmed on this machine: ${SECRET_CONFIRMED_HOW[edition](variable, command)}`,
    );
  }
}

// The session was stopped — cancelled, or its Runner ended — while it waited for its machine's answer.
export class ConfirmationStopped extends RejectedError {
  readonly code = 'CONFIRMATION_STOPPED';

  constructor() {
    super(
      'Stopped while it waited for its machine to confirm what its Policy runs outside the sandbox',
    );
  }
}

// Nobody answered on the machine within the session's timeout.
export class ConfirmationNotAnswered extends RejectedError {
  readonly code = 'CONFIRMATION_NOT_ANSWERED';

  constructor(minutes: number) {
    super(
      `Nobody confirmed on this machine, in Tillerly Desktop, what its Policy runs outside the sandbox within ${minutes} minutes`,
    );
  }
}

// An answer to a job that asks nothing now: answered already, or ended.
export class ConfirmationNotAsked extends NotFoundError {
  readonly code = 'CONFIRMATION_NOT_ASKED';

  constructor(id: string) {
    super(`No session waits for the confirmation ${id}: answered already, or ended`);
  }
}

// A line removed that this machine does not keep.
export class ConfirmationNotFound extends NotFoundError {
  readonly code = 'CONFIRMATION_NOT_FOUND';

  constructor(id: string) {
    super(`This machine keeps no confirmation ${id}`);
  }
}

// A line confirmed from the terminal on a machine with no pairing: a confirmation belongs to one.
export class ConfirmationNotPaired extends RejectedError {
  readonly code = 'CONFIRMATION_NOT_PAIRED';

  constructor() {
    super('This machine is not paired: pair it first, then confirm what its Policy runs');
  }
}

// A machine key that is not one (D176): never replaced by the Runner, which would ask every
// confirmation again unseen; its member removes it, and every confirmation is asked again.
export class MachineKeyUnreadable extends RejectedError {
  readonly code = 'MACHINE_KEY_UNREADABLE';

  constructor(path: string) {
    super(
      `${path} is not this machine's key: remove it, and every line it confirmed is asked again`,
    );
  }
}

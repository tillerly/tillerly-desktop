import {
  RUNNER_REFUSALS,
  RUNNER_UPDATE,
} from '@tillerly/runner/protocol/runners/runners.constants';
import {
  ConflictError,
  NotFoundError,
  RejectedError,
  UnauthenticatedError,
} from '../common/domain-error';
import { PAIRING_CODE_REFUSED, RUNNER_ON_ANOTHER_MACHINE } from './runners.constants';
import type { AnotherMachine } from './runners.interface';
import type { RunnerOnAnotherMachineAnswer } from './runners.types';

// A code that finds no open pairing: mistyped, approved already, or no Runner asks with it any more.
// The same refusal for each, so that the answer tells nothing of which.
export class PairingCodeRefused extends NotFoundError {
  readonly code = PAIRING_CODE_REFUSED;

  constructor() {
    super('This code is unknown or expired: enter the one your machine prints now');
  }
}

// A Runner asking about a pairing that is gone: it expired, or its Runner was revoked before it took
// its token. The Runner asks for a new one.
export class PairingExpired extends UnauthenticatedError {
  readonly code = 'PAIRING_EXPIRED';

  constructor() {
    super('This pairing expired: ask for a new one');
  }
}

// A token no Runner was given.
export class RunnerNotPaired extends UnauthenticatedError {
  readonly code = RUNNER_REFUSALS.notPaired;

  constructor() {
    super('This machine is not paired: pair it from Settings › This machine');
  }
}

// A token whose Runner was revoked, or replaced by a new pairing: the Runner forgets it.
export class RunnerRevoked extends UnauthenticatedError {
  readonly code = RUNNER_REFUSALS.revoked;

  constructor() {
    super('This machine was revoked: pair it again from Settings › This machine');
  }
}

export class NoRunnerPaired extends NotFoundError {
  readonly code = 'NO_RUNNER_PAIRED';

  constructor() {
    super('You have no machine yet: see Settings › This machine');
  }
}

// Check or Refresh asked of a member's Runner that is not connected: it checks its
// harnesses and reads the usage after its next hello.
export class RunnerOffline extends ConflictError {
  readonly code = 'RUNNER_OFFLINE';

  constructor() {
    super('Your machine is not connected: it can be asked once it is');
  }
}

// A Runner whose wire is older than the API accepts (D117): it prints how to update itself, and
// ends — its pairing kept, its credentials too.
export class RunnerTooOld extends RejectedError {
  readonly code = RUNNER_REFUSALS.tooOld;

  constructor() {
    super(`Tillerly on this machine is too old for this control plane: ${RUNNER_UPDATE}`);
  }
}

// A pairing approved while another machine of the person's is paired, without `replace` (D175):
// its answer names that machine, when it was last seen and its sessions running, which the dashboard
// and Tillerly Desktop ask about before replacing it.
export class RunnerOnAnotherMachine extends ConflictError {
  readonly code = RUNNER_ON_ANOTHER_MACHINE;

  constructor(private readonly other: AnotherMachine) {
    super(
      `Your sessions run on ${other.machine}. Pairing this one moves them here, and the ${other.runningSessions} running there stop.`,
    );
  }

  answer(): RunnerOnAnotherMachineAnswer {
    return {
      code: this.code,
      message: this.message,
      machine: this.other.machine,
      lastSeenAt: this.other.lastSeenAt?.toISOString() ?? null,
      runningSessions: this.other.runningSessions,
    };
  }
}

// One Runner at a time: a second one waits until the first one's stream closes.
export class RunnerAlreadyConnected extends ConflictError {
  readonly code = 'RUNNER_ALREADY_CONNECTED';

  constructor() {
    super('This machine is already connected');
  }
}

// A hello needs the stream it greets on, and comes once per stream.
export class RunnerNotConnected extends ConflictError {
  readonly code = 'RUNNER_NOT_CONNECTED';

  constructor() {
    super('Open GET /api/runner/events before saying hello');
  }
}

export class RunnerAlreadyGreeted extends ConflictError {
  readonly code = 'RUNNER_ALREADY_GREETED';

  constructor() {
    super('This stream already said hello');
  }
}

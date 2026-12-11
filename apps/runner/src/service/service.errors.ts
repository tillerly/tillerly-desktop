import { RejectedError } from '../common/domain-error';
import { RUNNER_BIN, RUNNER_SERVICE_INSTALL } from '../protocol/runners/runners.constants';

// Under its service nobody can approve a pairing code: the Runner is paired before.
export class ServiceRunnerNotPaired extends RejectedError {
  readonly code = 'SERVICE_RUNNER_NOT_PAIRED';
  constructor() {
    super(
      `This Runner is not paired: pair it in a terminal (${RUNNER_BIN} --url <control plane>), approve it on Settings › Runner, stop it with Ctrl+C, then run ${RUNNER_SERVICE_INSTALL}`,
    );
  }
}

// An --env (or --set) name with no value in this terminal: the service would record nothing for it.
export class ServiceVariableNotSet extends RejectedError {
  readonly code = 'SERVICE_VARIABLE_NOT_SET';
  constructor(names: readonly string[], flag = '--env') {
    super(`${flag} names what this terminal does not set: ${names.join(', ')}`);
  }
}

// service env changes the variables the member chose (D157): those the service records of its own —
// where Node and the harness are found, the data directory — are install's.
export class ServiceVariableReserved extends RejectedError {
  readonly code = 'SERVICE_VARIABLE_RESERVED';
  constructor(names: readonly string[]) {
    super(
      `The service records these itself, from the terminal it is installed from: ${names.join(', ')}. Run ${RUNNER_SERVICE_INSTALL} there to change them`,
    );
  }
}

// A value with a line break or another control character, which a service's file cannot hold whole:
// named by the variable, never by its value.
export class ServiceVariableUnwritable extends RejectedError {
  readonly code = 'SERVICE_VARIABLE_UNWRITABLE';
  constructor(names: readonly string[]) {
    super(
      `A service cannot record a value holding a line break or another control character: ${names.join(', ')}. Set it without one, or leave it out`,
    );
  }
}

// start, stop and restart act on the service installed (D157): there is none.
export class ServiceNotInstalled extends RejectedError {
  readonly code = 'SERVICE_NOT_INSTALLED';
  constructor(installCommand: string = RUNNER_SERVICE_INSTALL) {
    super(`Not installed. Install it with: ${installCommand}`);
  }
}
export class ServicePlatformUnsupported extends RejectedError {
  readonly code = 'SERVICE_PLATFORM_UNSUPPORTED';
  constructor(platform: string) {
    super(`No service of the user on ${platform}: macOS (launchd) and Linux (systemd --user) only`);
  }
}

// launchctl or systemctl refused: what it said, which names no secret.
export class ServiceManagerFailed extends RejectedError {
  readonly code = 'SERVICE_MANAGER_FAILED';
  constructor(command: string, said: string) {
    super(`${command} failed: ${said.trim()}`);
  }
}

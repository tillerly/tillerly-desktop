import { RejectedError } from '../common/domain-error';

// Under its service nobody can approve a pairing code: the Runner is paired before.
export class ServiceRunnerNotPaired extends RejectedError {
  readonly code = 'SERVICE_RUNNER_NOT_PAIRED';
  constructor() {
    super('This machine is not paired: pair it first, then its service is installed');
  }
}

// A variable to set with no value given: the service would record nothing for it.
export class ServiceVariableNotSet extends RejectedError {
  readonly code = 'SERVICE_VARIABLE_NOT_SET';
  constructor(names: readonly string[]) {
    super(`No value given for: ${names.join(', ')}`);
  }
}

// service env changes the variables the member chose (D157): those the service records of its own —
// where Node and the harness are found, the data directory — are install's.
export class ServiceVariableReserved extends RejectedError {
  readonly code = 'SERVICE_VARIABLE_RESERVED';
  constructor(names: readonly string[]) {
    super(`The service records these itself, when it is installed: ${names.join(', ')}`);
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
  constructor() {
    super('Not installed: Tillerly Desktop installs it once this machine is paired');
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

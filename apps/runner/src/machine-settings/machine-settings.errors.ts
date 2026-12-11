import { RejectedError } from '../common/domain-error';
import { CONFIG_USAGE } from './machine-settings.constants';

// The machine's settings file, there but not of its shape (D176): never read as none, which would
// drop the folders it denies; its person fixes it with `tillerly-runner config`, or removes it.
export class MachineSettingsUnreadable extends RejectedError {
  readonly code = 'MACHINE_SETTINGS_UNREADABLE';

  constructor(path: string) {
    super(`${path} is not this machine's settings: fix it, or remove it and set them again`);
  }
}

// A `tillerly-runner config` it cannot do: a word it does not know, a harness it does not run, a value
// that is not a path or a variable's name.
export class ConfigCommandRefused extends RejectedError {
  readonly code = 'CONFIG_COMMAND_REFUSED';

  constructor(reason: string) {
    super(`${reason}. ${CONFIG_USAGE}`);
  }
}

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

// A folder of code its sessions would never write all the same (D176): inside what their sandbox
// denies whatever the machine's settings add — Tillerly's data, the SSH keys, git's configuration, a
// login's files, a folder no session reads. Added, it would be announced as writable and stay closed.
export class CacheFolderProtected extends RejectedError {
  readonly code = 'CACHE_FOLDER_PROTECTED';

  constructor(folder: string) {
    super(
      `${folder} is inside what no session ever writes (Tillerly's data, your SSH keys, git's settings, a login's files or a folder sessions never read): refused`,
    );
  }
}

// A folder of code that is the home, or holds it (D227): `/`, `~`, `~/.` would let every session change
// what starts at the next login (`~/Library/LaunchAgents`, `~/.config/systemd/user`) and the programs
// kept in the home, outside the sandbox. The shell's start files Claude Code's sandbox denies itself.
export class CacheFolderHoldsHome extends RejectedError {
  readonly code = 'CACHE_FOLDER_HOLDS_HOME';

  constructor(folder: string) {
    super(
      `${folder} is your home, or holds it: add a folder inside your home, never your home itself`,
    );
  }
}

// A folder added as never read that no session reads already (D227): Tillerly's data, the SSH keys, a
// login's files, the folders of the logins it keeps from them. Added, it would read as one more.
export class FolderNeverReadAlready extends RejectedError {
  readonly code = 'FOLDER_NEVER_READ_ALREADY';

  constructor(folder: string) {
    super(`${folder} is never read by a session already: Tillerly keeps it from them`);
  }
}

// A folder links may lead to that no session reads (D227): allowed, a link there would still be denied
// by the sandbox, and the list would say otherwise.
export class LinkIntoNeverRead extends RejectedError {
  readonly code = 'LINK_INTO_NEVER_READ';

  constructor(folder: string) {
    super(
      `${folder} is never read by a session (Tillerly's data, your SSH keys, a login's files or a folder kept from them): no link may lead there`,
    );
  }
}

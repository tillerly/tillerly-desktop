import type {
  ConfigListAction,
  ConfigListWord,
} from '@tillerly/runner/protocol/machine-settings/machine-settings.types';
import type { MachineAction } from '../../bridge/bridge.types';
import type { AppPhase } from '../runner-app.types';
import type { AskedChangeKind, FolderChangeKind, MachineChangeAsk } from './machine.types';

// The page of the dashboard that shows the machine: Settings › This machine (D206), its path the API's.
export { RUNNER_SETTINGS_PATH as MACHINE_PAGE } from '@tillerly/contracts/runners/runners.constants';

// When each change is asked first (D206): what lets a session write, read or reach more, and what names
// the program or gives a variable to what runs the sessions, always.
export const CHANGE_ASKED: Readonly<Record<AskedChangeKind, MachineChangeAsk>> = {
  add_cache: 'always',
  remove_no_read: 'always',
  allow_link: 'always',
  set_harness_path: 'always',
  unset_harness_path: 'always',
  set_variable: 'always',
  remove_variable: 'while_running',
};

// The words of the Runner's `config` command that change each list of folders.
export const FOLDER_WORDS: Readonly<
  Record<FolderChangeKind, readonly [ConfigListWord, ConfigListAction]>
> = {
  add_cache: ['cache', 'add'],
  remove_cache: ['cache', 'remove'],
  add_no_read: ['no-read', 'add'],
  remove_no_read: ['no-read', 'remove'],
  allow_link: ['link-allow', 'add'],
  disallow_link: ['link-allow', 'remove'],
};

// How long the Runner's `config` command may take: it starts, reads or writes one file, and ends.
export const CONFIG_TIMEOUT_MS = 30_000;

// What says a link leads nowhere: it is gone, what it named is, or it loops.
export const LINK_NOWHERE_CODES: readonly string[] = ['ENOENT', 'ENOTDIR', 'ELOOP'];

// How a path under the person's home may be typed.
export const HOME_PREFIX = '~/';

// What each phase offers of the pairing, with another's control plane: none of it with this machine's own
// API, where the application pairs by itself (D205).
export const PAIRING_ACTIONS: Readonly<Partial<Record<AppPhase, readonly MachineAction[]>>> = {
  not_paired: ['pair'],
  revoked: ['pair'],
  pairing: ['cancel_pairing'],
};

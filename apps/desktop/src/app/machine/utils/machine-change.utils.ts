import { Injectable } from '@nestjs/common';
import {
  CONFIG_UNSET,
  HARNESS_PATH_SUFFIX,
} from '@tillerly/runner/protocol/machine-settings/machine-settings.constants';
import { join, resolve } from 'node:path';
import type { MachineChange } from '../../../bridge/bridge.types';
import { SERVICE_VERBS } from '../../runner-app.constants';
import type { EnvironmentVariable } from '../../runner-app.interface';
import { FOLDER_WORDS, HOME_PREFIX } from '../machine.constants';
import type { MachineChangePlan } from '../machine.interface';
import type { FolderChangeKind, MachineStep } from '../machine.types';

// A change of the machine as its steps (D206): a list of folders and a harness's path through the
// Runner's `config` command, the settings' one writer; a variable in two, its name in the settings — or
// a session would not be given it — and its value in the service. A path is made whole first, so that the
// dialog names the folder that is really changed.
@Injectable()
export class MachineChangeUtils {
  planOf(change: MachineChange, homeDir: string): MachineChangePlan {
    switch (change.kind) {
      case 'set_harness_path':
        return this.harnessPath(change.harness, this.wholePathOf(change.path, homeDir));
      case 'unset_harness_path':
        return {
          kind: change.kind,
          subject: change.harness,
          steps: [this.config([this.pathWordOf(change.harness), `--${CONFIG_UNSET}`])],
        };
      case 'set_variable':
        return {
          kind: change.kind,
          subject: change.name,
          steps: [
            this.config(['variable', 'add', change.name]),
            this.service([{ name: change.name, value: change.value }], []),
          ],
        };
      case 'remove_variable':
        return {
          kind: change.kind,
          subject: change.name,
          steps: [
            this.service([], [change.name]),
            this.config(['variable', 'remove', change.name]),
          ],
        };
      default:
        return this.folder(change.kind, this.wholePathOf(change.path, homeDir));
    }
  }

  private folder(kind: FolderChangeKind, path: string): MachineChangePlan {
    return {
      kind,
      subject: path,
      steps: [this.config(Array.of<string>(FOLDER_WORDS[kind][0], FOLDER_WORDS[kind][1], path))],
    };
  }

  private harnessPath(harness: string, path: string): MachineChangePlan {
    return {
      kind: 'set_harness_path',
      subject: path,
      steps: [this.config([this.pathWordOf(harness), path])],
    };
  }

  private wholePathOf(path: string, homeDir: string): string {
    return resolve(
      path.startsWith(HOME_PREFIX) ? join(homeDir, path.slice(HOME_PREFIX.length)) : path,
    );
  }

  private pathWordOf(harness: string): string {
    return `${harness}${HARNESS_PATH_SUFFIX}`;
  }

  private config(words: readonly string[]): MachineStep {
    return { kind: 'config', words };
  }

  private service(set: readonly EnvironmentVariable[], unset: readonly string[]): MachineStep {
    return { kind: 'service', request: { command: SERVICE_VERBS.env, set, unset } };
  }
}

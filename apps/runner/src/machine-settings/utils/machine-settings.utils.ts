import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { NONE_ADDED } from '../machine-settings.constants';
import { ConfigCommandRefused, MachineSettingsUnreadable } from '../machine-settings.errors';
import type { MachineSettings } from '../../protocol/machine-settings/machine-settings.types';
import type { MachineSettingsList } from '../machine-settings.types';

// The machine's settings changed by one command, every field written (no spread): a harness's path set
// or unset, a value added to or removed from a list, each once.
@Injectable()
export class MachineSettingsUtils {
  // The machine's settings before any is written: nothing named, nothing added.
  none(): MachineSettings {
    return { harnessPaths: {}, caches: [], noRead: [], variables: [], linkAllow: [] };
  }

  // A word that names no harness's path this Runner runs.
  pathWordRefusalOf(word: string, isHarnessPath: boolean): DomainError | null {
    return isHarnessPath ? null : new ConfigCommandRefused(`${word} is no setting of this machine`);
  }

  // A file there that did not read as settings is refused, never read as none: it may deny folders.
  unreadableOf(read: MachineSettings | null, exists: boolean, path: string): DomainError | null {
    return read === null && exists ? new MachineSettingsUnreadable(path) : null;
  }

  withHarnessPath(settings: MachineSettings, key: string, path: string | null): MachineSettings {
    const paths = Object.entries(settings.harnessPaths)
      .filter(([harness]) => harness !== key)
      .concat(path === null ? [] : [[key, path]]);
    return {
      harnessPaths: Object.fromEntries(paths),
      caches: settings.caches,
      noRead: settings.noRead,
      variables: settings.variables,
      linkAllow: settings.linkAllow,
    };
  }

  withAdded(settings: MachineSettings, list: MachineSettingsList, value: string): MachineSettings {
    return this.withList(settings, list, Array.from(new Set(settings[list].concat(value))));
  }

  withRemoved(
    settings: MachineSettings,
    list: MachineSettingsList,
    value: string,
  ): MachineSettings {
    return this.withList(
      settings,
      list,
      settings[list].filter((kept) => kept !== value),
    );
  }

  // The settings as a terminal says them: one line per field, its values or "none".
  linesOf(settings: MachineSettings): string[] {
    const paths = Object.entries(settings.harnessPaths).map(
      ([key, path]) => `${key}-path   ${path}`,
    );
    return paths.concat(
      `caches     ${this.listOf(settings.caches)}`,
      `no-read    ${this.listOf(settings.noRead)}`,
      `variables  ${this.listOf(settings.variables)}`,
      `link-allow ${this.listOf(settings.linkAllow)}`,
    );
  }

  // A list as a terminal says it: its values, or that none was added.
  private listOf(values: readonly string[]): string {
    return values.join(', ') || NONE_ADDED;
  }

  private withList(
    settings: MachineSettings,
    list: MachineSettingsList,
    values: string[],
  ): MachineSettings {
    const lists: Record<MachineSettingsList, string[]> = {
      caches: settings.caches,
      noRead: settings.noRead,
      variables: settings.variables,
      linkAllow: settings.linkAllow,
    };
    lists[list] = values;
    return {
      harnessPaths: settings.harnessPaths,
      caches: lists.caches,
      noRead: lists.noRead,
      variables: lists.variables,
      linkAllow: lists.linkAllow,
    };
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { assertNoRefusal } from '../common/assert';
import type { DomainError } from '../common/domain-error';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { HarnessAdapters } from '../harnesses/harness-adapters';
import {
  CONFIG_SHOW,
  HARNESS_PATH_SUFFIX,
} from '../protocol/machine-settings/machine-settings.constants';
import type {
  ConfigListAction,
  ConfigListWord,
  MachineSettings,
} from '../protocol/machine-settings/machine-settings.types';
import {
  absolutePathSchema,
  configListActionSchema,
  configListWordSchema,
  variableNameSchema,
} from '../protocol/machine-settings/machine-settings.validators';
import { NO_REFUSAL } from './machine-settings.constants';
import type { ProtectedPlaces } from './machine-settings.interface';
import type { ConfigArguments, MachineSettingsList } from './machine-settings.types';
import { configValueSchema } from './machine-settings.validators';
import { MachineSettingsService } from './machine-settings.service';
import { MachineSettingsUtils } from './utils/machine-settings.utils';
import { SandboxFoldersUtils } from './utils/sandbox-folders.utils';

// tillerly-runner config (D176): the machine's settings written by its
// person from a terminal, or by Tillerly Desktop for them, the Runner their one writer — `show`, `<harness>-path <path> | --unset`, and
// `cache`, `no-read`, `variable`, `link-allow` with `add` or `remove`. A path is made absolute from the terminal's
// folder; a folder the sandbox would not honour is refused (SandboxFoldersUtils, D227).
// What it did, printed.
@Injectable()
export class ConfigCommandsService {
  // Each list by its word, and how a value of it is read. A folder of code is made absolute alone: `/`,
  // which the protocol's path refuses in zod's words, is refused as what holds the home (D227).
  private readonly lists: Record<
    ConfigListWord,
    { list: MachineSettingsList; valueOf: (value: string) => string }
  > = {
    cache: { list: 'caches', valueOf: (value) => resolve(value) },
    'no-read': { list: 'noRead', valueOf: (value) => absolutePathSchema.parse(resolve(value)) },
    variable: { list: 'variables', valueOf: (value) => variableNameSchema.parse(value) },
    'link-allow': {
      list: 'linkAllow',
      valueOf: (value) => absolutePathSchema.parse(resolve(value)),
    },
  };

  private readonly actions: Record<
    ConfigListAction,
    (settings: MachineSettings, list: MachineSettingsList, value: string) => MachineSettings
  > = {
    add: (settings, list, value) => this.utils.withAdded(settings, list, value),
    remove: (settings, list, value) => this.utils.withRemoved(settings, list, value),
  };

  // What refuses a value added to a list, or removed from it: a folder added that the sandbox would
  // not honour (D227) — the home as a folder of code, a folder never read already, a link into one.
  private readonly refusals: Record<
    ConfigListAction,
    Record<
      ConfigListWord,
      (value: string, settings: MachineSettings) => Promise<DomainError | null>
    >
  > = {
    add: {
      cache: (value, settings) => this.folders.cacheRefusalOf(value, this.placesOf(settings)),
      'no-read': (value, settings) => this.folders.noReadRefusalOf(value, this.placesOf(settings)),
      variable: () => NO_REFUSAL,
      'link-allow': (value, settings) => this.folders.linkRefusalOf(value, this.placesOf(settings)),
    },
    remove: {
      cache: () => NO_REFUSAL,
      'no-read': () => NO_REFUSAL,
      variable: () => NO_REFUSAL,
      'link-allow': () => NO_REFUSAL,
    },
  };

  // What the command answers: the settings as a terminal says them, or whole on one line for the
  // application that ran it (D206).
  private readonly answers: Readonly<
    Record<`${boolean}`, (settings: MachineSettings) => string[]>
  > = {
    true: (settings) => [JSON.stringify(settings)],
    false: (settings) => this.utils.linesOf(settings),
  };

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly settings: MachineSettingsService,
    private readonly utils: MachineSettingsUtils,
    private readonly harnesses: HarnessAdapters,
    private readonly folders: SandboxFoldersUtils,
  ) {}

  // What a command's word does, the first way that holds: show, a list, else a harness's path.
  private readonly ways: readonly {
    holds: (word: string) => boolean;
    run: (args: ConfigArguments) => Promise<MachineSettings>;
  }[] = [
    { holds: (word) => word === CONFIG_SHOW, run: () => Promise.resolve(this.settings.read()) },
    {
      holds: (word) => configListWordSchema.safeParse(word).success,
      run: (args) => this.changeList(args),
    },
    { holds: () => true, run: (args) => this.changePath(args) },
  ];

  async run(args: ConfigArguments): Promise<string[]> {
    const word = args.positionals[1];
    const way = this.ways.find((each) => each.holds(word)) ?? this.ways[this.ways.length - 1];
    return this.answers[`${args.json}`](await way.run(args));
  }

  // `<harness>-path <path>`, or `--unset`: a harness this Runner runs, by its key.
  private async changePath({ positionals, unset }: ConfigArguments): Promise<MachineSettings> {
    const word = positionals[1];
    const key = word.slice(0, -HARNESS_PATH_SUFFIX.length);
    assertNoRefusal(
      this.utils.pathWordRefusalOf(
        word,
        word.endsWith(HARNESS_PATH_SUFFIX) && this.harnesses.has(key),
      ),
    );
    const path = unset
      ? null
      : absolutePathSchema.parse(resolve(configValueSchema.parse(positionals[2])));
    const changed = this.utils.withHarnessPath(this.settings.read(), key, path);
    await this.settings.write(changed);
    return changed;
  }

  // `<list> add|remove <value>`.
  private async changeList({ positionals }: ConfigArguments): Promise<MachineSettings> {
    const word = configListWordSchema.parse(positionals[1]);
    const action = configListActionSchema.parse(positionals[2]);
    const { list, valueOf } = this.lists[word];
    const settings = this.settings.read();
    const value = valueOf(configValueSchema.parse(positionals[3]));
    assertNoRefusal(await this.refusals[action][word](value, settings));
    const changed = this.actions[action](settings, list, value);
    await this.settings.write(changed);
    return changed;
  }

  // Where no session writes or reads on this machine, by its settings.
  private placesOf(settings: MachineSettings): ProtectedPlaces {
    return { home: homedir(), dataDir: this.config.dataDir, noRead: settings.noRead };
  }
}

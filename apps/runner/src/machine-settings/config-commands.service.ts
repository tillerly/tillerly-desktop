import { Injectable } from '@nestjs/common';
import { resolve } from 'node:path';
import { assertNoRefusal } from '../common/assert';
import { HarnessAdapters } from '../harnesses/harness-adapters';
import { HARNESS_PATH_SUFFIX } from './machine-settings.constants';
import type {
  ConfigArguments,
  ConfigListAction,
  ConfigListWord,
  MachineSettings,
  MachineSettingsList,
} from './machine-settings.types';
import {
  absolutePathSchema,
  configListActionSchema,
  configListWordSchema,
  configValueSchema,
  variableNameSchema,
} from './machine-settings.validators';
import { MachineSettingsService } from './machine-settings.service';
import { MachineSettingsUtils } from './utils/machine-settings.utils';

// tillerly-runner config (D176): the machine's settings written by its
// person from a terminal, the Runner their one writer — `show`, `<harness>-path <path> | --unset`, and
// `cache`, `no-read`, `variable`, `link-allow` with `add` or `remove`. A path is made absolute from the terminal's
// folder. What it did, printed.
@Injectable()
export class ConfigCommandsService {
  // Each list by its word, and how a value of it is read.
  private readonly lists: Record<
    ConfigListWord,
    { list: MachineSettingsList; valueOf: (value: string) => string }
  > = {
    cache: { list: 'caches', valueOf: (value) => absolutePathSchema.parse(resolve(value)) },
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

  constructor(
    private readonly settings: MachineSettingsService,
    private readonly utils: MachineSettingsUtils,
    private readonly harnesses: HarnessAdapters,
  ) {}

  // What a command's word does, the first way that holds: show, a list, else a harness's path.
  private readonly ways: readonly {
    holds: (word: string) => boolean;
    run: (args: ConfigArguments) => Promise<MachineSettings>;
  }[] = [
    { holds: (word) => word === 'show', run: () => Promise.resolve(this.settings.read()) },
    {
      holds: (word) => configListWordSchema.safeParse(word).success,
      run: (args) => this.changeList(args),
    },
    { holds: () => true, run: (args) => this.changePath(args) },
  ];

  async run(args: ConfigArguments): Promise<string[]> {
    const word = args.positionals[1];
    const way = this.ways.find((each) => each.holds(word)) ?? this.ways[this.ways.length - 1];
    return this.utils.linesOf(await way.run(args));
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
    const changed = this.actions[action](
      this.settings.read(),
      list,
      valueOf(configValueSchema.parse(positionals[3])),
    );
    await this.settings.write(changed);
    return changed;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import type { MachineChange } from '../../bridge/bridge.types';
import { RUNNER_HOST } from '../../config/config.constants';
import type { RunnerHost } from '../../config/config.interface';
import { ConfirmationsService } from '../confirmations.service';
import type { CommandResult } from '../runner-app.interface';
import { RunnerCommandsService } from '../runner-commands.service';
import { ServiceCommands } from '../service-commands/service-commands.port';
import { AppMachineSettingsService } from './app-machine-settings.service';
import type { MachineChangePlan } from './machine.interface';
import type { MachineStep } from './machine.types';
import { AppWordsUtils } from '../utils/app-words.utils';
import { LinkFolderUtils } from './utils/link-folder.utils';
import { MachineChangeUtils } from './utils/machine-change.utils';

// The changes Settings › This machine and Harness ask of the machine (D206): what opens the sandbox
// wider, names the program that runs or gives a variable to what runs the sessions is confirmed in a
// dialog of this process, which the page cannot press; then each step in order, the first refused ending
// them, what it said kept as a command's is. One change at a time, from its question to its last step:
// another asked meanwhile — a second press, another command of the machine running — is refused before
// anything is asked, in words of its own.
@Injectable()
export class AppMachineChangesService {
  // Whether a change is under way, its question included: read and set in the call that asks, before
  // any await.
  private underWay = false;

  constructor(
    private readonly settings: AppMachineSettingsService,
    private readonly services: ServiceCommands,
    private readonly commands: RunnerCommandsService,
    private readonly confirmations: ConfirmationsService,
    private readonly changes: MachineChangeUtils,
    private readonly links: LinkFolderUtils,
    private readonly words: AppWordsUtils,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
  ) {}

  // Whether it was done: false when it was not confirmed, when a step of it was refused, and when the link
  // it names leads to no folder of this machine.
  async change(change: MachineChange): Promise<boolean> {
    if (this.underWay || this.commands.busy.value !== null) {
      return this.commands.keepOutcome({ ok: false, said: this.words.t('changeUnderWay') }, null);
    }
    this.underWay = true;
    try {
      const named = await this.links.named(change);
      return await (named === null
        ? this.commands.keepOutcome({ ok: false, said: this.words.t('link.nowhere') }, null)
        : this.confirmed(this.changes.planOf(named, this.host.homeDir)));
    } finally {
      this.underWay = false;
    }
  }

  private confirmed(plan: MachineChangePlan): Promise<boolean> {
    return this.confirmations.whenChanging(plan, () => this.run(plan));
  }

  private async run(plan: MachineChangePlan): Promise<boolean> {
    const result = await this.commands.during('saving', () =>
      plan.steps.reduce<Promise<CommandResult>>(
        async (before, step) => {
          const last = await before;
          return last.ok ? this.did(step) : last;
        },
        Promise.resolve({ ok: true, said: '' }),
      ),
    );
    return this.commands.keepOutcome(result, null);
  }

  private did(step: MachineStep): Promise<CommandResult> {
    return step.kind === 'config'
      ? this.settings.run(step.words)
      : this.services.runner(step.request);
  }
}

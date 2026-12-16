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
import { MachineChangeUtils } from './utils/machine-change.utils';

// The changes Settings › This machine and Harness ask of the machine (D206): what opens the sandbox
// wider, names the program that runs or gives a variable to what runs the sessions is confirmed in a
// dialog of this process, which the page cannot press; then each step in order, the first refused ending
// them, what it said kept as a command's is. One change at a time.
@Injectable()
export class AppMachineChangesService {
  constructor(
    private readonly settings: AppMachineSettingsService,
    private readonly services: ServiceCommands,
    private readonly commands: RunnerCommandsService,
    private readonly confirmations: ConfirmationsService,
    private readonly changes: MachineChangeUtils,
    @Inject(RUNNER_HOST) private readonly host: RunnerHost,
  ) {}

  // Whether it was done: false when it was not confirmed, and when a step of it was refused.
  change(change: MachineChange): Promise<boolean> {
    const plan = this.changes.planOf(change, this.host.homeDir);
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
    return this.commands.said(result, null);
  }

  private did(step: MachineStep): Promise<CommandResult> {
    return step.kind === 'config'
      ? this.settings.run(step.words)
      : this.services.runner(step.request);
  }
}

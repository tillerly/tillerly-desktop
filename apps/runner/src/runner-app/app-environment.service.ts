import { Injectable } from '@nestjs/common';
import { ConfirmationsService } from './confirmations.service';
import { RunnerCommandsService } from './runner-commands.service';
import { SERVICE_OPTIONS } from '../service/service.constants';
import { SERVICE_VERBS } from './runner-app.constants';
import type { EnvironmentChange } from './runner-app.types';

// Environment of the sessions: the variables changed in the window, saved with
// `tillerly-runner service env`, which writes the service again and restarts the Runner — asked first
// while sessions run. The values typed are given to that command only, in its environment: never
// in its arguments, which any user of the machine may list.
@Injectable()
export class AppEnvironmentService {
  constructor(
    private readonly confirmations: ConfirmationsService,
    private readonly commands: RunnerCommandsService,
  ) {}

  // Whether it was saved — run, its failure kept for the window —, false when it was not confirmed.
  save(change: EnvironmentChange): Promise<boolean> {
    const args = Array.of<string>(SERVICE_VERBS.env)
      .concat(change.set.flatMap((variable) => [SERVICE_OPTIONS.set, variable.name]))
      .concat(change.unset.flatMap((name) => [SERVICE_OPTIONS.unset, name]));
    const given = Object.fromEntries(change.set.map((variable) => [variable.name, variable.value]));
    return this.confirmations.when('save', () => this.commands.service('saving', args, given));
  }
}

import { Injectable } from '@nestjs/common';
import { ConfirmationsService } from './confirmations.service';
import { RunnerCommandsService } from './runner-commands.service';
import { SERVICE_VERBS } from './runner-app.constants';
import type { EnvironmentChange } from './runner-app.types';

// Environment of the sessions: the variables changed in the window, saved by writing the Runner's
// service again, which restarts the Runner — asked first while sessions run. The values typed go to
// that write only, never to a command's arguments, which any user of the machine may list.
@Injectable()
export class AppEnvironmentService {
  constructor(
    private readonly confirmations: ConfirmationsService,
    private readonly commands: RunnerCommandsService,
  ) {}

  // Whether it was saved — run, its failure kept for the window —, false when it was not confirmed.
  save(change: EnvironmentChange): Promise<boolean> {
    return this.confirmations.when('save', () =>
      this.commands.service('saving', {
        command: SERVICE_VERBS.env,
        set: change.set,
        unset: change.unset,
      }),
    );
  }
}

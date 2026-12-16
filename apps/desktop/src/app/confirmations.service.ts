import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../common/utils/optional.utils';
import { AppViewService } from './app-view.service';
import { Desktop } from './desktop/desktop.port';
import type { MachineChangePlan } from './machine/machine.interface';
import type { Question } from './runner-app.interface';
import type { ConfirmedAction } from './runner-app.types';
import { ConfirmationUtils } from './utils/confirmation.utils';

// The questions asked before an action, with the sessions running now: Stop, Restart and Update only while
// some run, Pair again… always; and before a change of the machine, by what it opens (D206). The task runs when nothing is asked, or when it is
// confirmed, and says whether it did what was asked.
@Injectable()
export class ConfirmationsService {
  constructor(
    private readonly views: AppViewService,
    private readonly desktop: Desktop,
    private readonly confirmations: ConfirmationUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // Whether it was done: false when it was asked and not confirmed, and when the task says it failed.
  when(action: ConfirmedAction, task: () => Promise<boolean>): Promise<boolean> {
    return this.once(this.confirmations.questionOf(action, this.views.current().sessions), task);
  }

  // The same before a change of the machine.
  whenChanging(plan: MachineChangePlan, task: () => Promise<boolean>): Promise<boolean> {
    return this.once(
      this.confirmations.questionOfChange(plan, this.views.current().sessions),
      task,
    );
  }

  private async once(question: Question | null, task: () => Promise<boolean>): Promise<boolean> {
    const answers = await Promise.all(
      this.optional.listOf(question).map((asked) => this.desktop.ask(asked)),
    );
    const confirmed = answers.every(Boolean);
    const done = await Promise.all(this.optional.itemsWhen(confirmed, [task]).map((run) => run()));
    return confirmed && done.every(Boolean);
  }
}

import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunnerSessionStatus } from '@tillerly/runner/protocol/control/control.types';
import { ASKED_ALWAYS } from '../runner-app.constants';
import { CHANGE_ASKED } from '../machine/machine.constants';
import type { MachineChangePlan } from '../machine/machine.interface';
import type {
  AskedChangeKind,
  MachineChangeAsk,
  MachineChangeKind,
} from '../machine/machine.types';
import type { Question } from '../runner-app.interface';
import type { ConfirmedAction } from '../runner-app.types';
import { AppWordsUtils } from './app-words.utils';

// What is asked before an action: Stop, Restart and Update only while sessions run — they fail —, Pair
// again… always; and before a change of the machine, by its kind (CHANGE_ASKED); null when nothing is.
@Injectable()
export class ConfirmationUtils {
  private readonly asks: Readonly<Record<MachineChangeAsk, (running: boolean) => boolean>> = {
    always: () => true,
    while_running: (running) => running,
  };

  constructor(
    private readonly words: AppWordsUtils,
    private readonly optional: OptionalUtils,
  ) {}

  questionOf(action: ConfirmedAction, sessions: readonly RunnerSessionStatus[]): Question | null {
    const asked = ASKED_ALWAYS[action] || sessions.length > 0;
    return (
      this.optional
        .itemsWhen(asked, [action])
        .map((asking) => this.words.questionOf(asking, sessions))
        .at(0) ?? null
    );
  }

  questionOfChange(
    plan: MachineChangePlan,
    sessions: readonly RunnerSessionStatus[],
  ): Question | null {
    return (
      [plan.kind]
        .filter(this.isAsked)
        .filter((kind) => this.asks[CHANGE_ASKED[kind]](sessions.length > 0))
        .map((kind) => this.words.questionOfChange(kind, plan, sessions))
        .at(0) ?? null
    );
  }

  private isAsked(this: void, kind: MachineChangeKind): kind is AskedChangeKind {
    return kind in CHANGE_ASKED;
  }
}

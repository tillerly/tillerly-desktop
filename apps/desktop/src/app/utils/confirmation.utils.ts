import { Injectable } from '@nestjs/common';
import { OptionalUtils } from '../../common/utils/optional.utils';
import type { RunnerSessionStatus } from '@tillerly/runner/protocol/control/control.types';
import { ASKED_ALWAYS } from '../runner-app.constants';
import type { Question } from '../runner-app.interface';
import type { ConfirmedAction } from '../runner-app.types';
import { AppWordsUtils } from './app-words.utils';

// What is asked before an action: Stop, Restart, Update and Save only while sessions run — they
// fail —, Pair again… always; null when nothing is.
@Injectable()
export class ConfirmationUtils {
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
}

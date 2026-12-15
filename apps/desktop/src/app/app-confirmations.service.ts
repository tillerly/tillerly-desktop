import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { distinctUntilChanged, filter, map, type Subscription } from 'rxjs';
import { assertNoRefusal } from '../common/assert';
import type { ConfirmationAnswer } from '@tillerly/runner/protocol/control/control.types';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { Desktop } from './desktop/desktop.port';
import { RunnerWriteRefused } from './runner-app.errors';
import { AppWordsUtils } from './utils/app-words.utils';

// The Machine confirmations as the Runner app holds them (D160): a job of its Runner
// waiting for its machine's answer opens the window by itself, in front — the window shows it over
// any screen (AppViewUtils) —, and the member's answer and a line removed go to the Runner on its
// control socket, the one writer of what the machine confirmed.
@Injectable()
export class AppConfirmationsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription: Subscription | null = null;

  constructor(
    private readonly socket: RunnerSocket,
    private readonly desktop: Desktop,
    private readonly words: AppWordsUtils,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = this.socket.status
      .pipe(
        map((status) => status?.asking.at(0)?.id ?? null),
        distinctUntilChanged(),
        filter((id): id is string => id !== null),
      )
      .subscribe(() => this.desktop.openWindow(this.words.t('window.confirm.title')));
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  // The member's answer, every line of the job at once: refused when its Runner did not take it — the
  // session ended meanwhile, or the Runner stopped.
  async answer(answer: ConfirmationAnswer): Promise<void> {
    const taken = await this.socket.answer(answer);
    assertNoRefusal(this.refusalOf(taken, 'its answer'));
  }

  async forget(id: string): Promise<void> {
    const taken = await this.socket.forget(id);
    assertNoRefusal(this.refusalOf(taken, 'the confirmation removed'));
  }

  private refusalOf(taken: boolean, what: string): RunnerWriteRefused | null {
    return [taken].filter((took) => !took).map(() => new RunnerWriteRefused(what))[0] ?? null;
  }
}

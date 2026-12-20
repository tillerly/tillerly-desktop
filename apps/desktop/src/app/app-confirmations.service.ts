import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { distinctUntilChanged, map, type Subscription } from 'rxjs';
import { assertNoRefusal } from '../common/assert';
import type { ConfirmationAnswer } from '@tillerly/runner/protocol/control/control.types';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { Desktop } from './desktop/desktop.port';
import { RunnerWriteRefused } from './runner-app.errors';
import { AppWordsUtils } from './utils/app-words.utils';

// The Machine confirmations as the Runner app holds them (D160): a job of its Runner
// waiting for its machine's answer opens a window of its own, in front, closed once none waits — once per
// job: closed by the person, it opens again only when they ask, from the tray or Settings › This machine
// (D220); and the member's answer, and a line removed on Settings › This machine, go to the Runner on its
// control socket, the one writer of what the machine confirmed.
@Injectable()
export class AppConfirmationsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription: Subscription | null = null;
  // The first job waiting, while one does.
  private asking: string | null = null;

  // The window by whether a job waits: opened for each one, closed after the last.
  private readonly windows: Readonly<Record<`${boolean}`, () => void>> = {
    true: () => this.desktop.openConfirmation(this.words.t('window.confirm.title')),
    false: () => this.desktop.closeConfirmation(),
  };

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
      )
      .subscribe((id) => {
        this.asking = id;
        this.windows[`${id !== null}`]();
      });
  }

  // The window opened again, or brought forward, while a job asks: the person closed it (D220).
  reopen(): void {
    if (this.asking === null) {
      return;
    }
    this.windows.true();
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
    if (taken) {
      return null;
    }
    return new RunnerWriteRefused(what);
  }
}

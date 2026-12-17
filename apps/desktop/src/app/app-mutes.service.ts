import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BehaviorSubject, type Subscription } from 'rxjs';
import { assertFound } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { NotificationMutesStore } from './notifications/notification-mutes.port';
import { NotificationsStream } from './notifications/notifications-stream.port';
import { NotificationMutesNotRead } from './runner-app.errors';
import type { MutesView } from './runner-app.interface';
import type { NotificationMute } from './runner-app.types';
import { NotificationMutesUtils } from './utils/notification-mutes.utils';

// The member's notification mutes in the Runner app (D161): their control plane's, read at the app's
// start and each time its stream of notifications opens — a machine paired, the control plane back —,
// and replaced whole by a box of the window's Notifications. One request at a time, in the order asked:
// a change is written over the list the one before it left. Not read, the boxes are off and the view
// says why; a change not taken leaves the mutes as they were and says so. Nothing kept on the machine.
@Injectable()
export class AppMutesService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  readonly mutes = new BehaviorSubject<MutesView>({ muted: null, problem: null });
  private subscription: Subscription | null = null;
  // The last request asked, done or not: the next one starts after it.
  private last: Promise<void> = Promise.resolve();

  constructor(
    private readonly store: NotificationMutesStore,
    private readonly stream: NotificationsStream,
    private readonly rules: NotificationMutesUtils,
    private readonly errors: ErrorUtils,
  ) {}

  onApplicationBootstrap(): void {
    void this.read();
    this.subscription = this.stream.opened.subscribe(() => void this.read());
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  // A kind muted, or shown again: at once, on every machine of the member.
  mute(change: NotificationMute): Promise<void> {
    return this.inTurn(() => this.save(change));
  }

  private read(): Promise<void> {
    return this.inTurn(() => this.readNow());
  }

  // A refusal is its caller's alone: the next request starts all the same.
  private inTurn(work: () => Promise<void>): Promise<void> {
    const done = this.last.then(work);
    this.last = Promise.allSettled([done]).then(() => undefined);
    return done;
  }

  private async save(change: NotificationMute): Promise<void> {
    const muted = assertFound(this.mutes.value.muted, () => new NotificationMutesNotRead());
    await this.store.save({ muted: this.rules.changed(muted, change) }).then(
      (saved) => this.mutes.next({ muted: saved.muted, problem: null }),
      (error: unknown) => {
        this.logger.warn(
          `The notifications' change was not saved: ${this.errors.messageOf(error)}`,
        );
        this.mutes.next({ muted, problem: 'not_saved' });
      },
    );
  }

  private async readNow(): Promise<void> {
    await this.store.read().then(
      (read) => this.mutes.next({ muted: read.muted, problem: null }),
      (error: unknown) =>
        this.mutes.next({ muted: null, problem: this.rules.readProblemOf(error) }),
    );
  }
}

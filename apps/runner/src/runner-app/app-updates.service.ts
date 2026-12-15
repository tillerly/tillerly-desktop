import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BehaviorSubject, type Subscription } from 'rxjs';
import { assertNoRefusal } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { TextUtils } from '../common/utils/text.utils';
import type { DesktopUpdate } from '../protocol/desktop/bridge/bridge.types';
import { NO_UPDATE, UPDATE_READ_EVERY_MS } from './runner-app.constants';
import { RunnerAppNoUpdate } from './runner-app.errors';
import type { UpdaterEvent } from './runner-app.types';
import { AppUpdater } from './updater/app-updater.port';
import { UpdateStateUtils } from './utils/update-state.utils';

// Tillerly Desktop's update (D171): its feed asked at the start and once a day;
// a newer version announced to the dashboard's banner and This machine, downloaded only when the person
// asks, and installed only by Restart to update — asked first while sessions run (by
// AppActionsService, which holds the questions: the view reads this state): installing
// quits the application, and its Runner's service, which runs the application's binary, starts again on
// the new one (AppServiceFollowService). Its state is a state machine (UPDATE_TRANSITIONS).
@Injectable()
export class AppUpdatesService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AppUpdatesService.name);
  readonly state = new BehaviorSubject<DesktopUpdate>(NO_UPDATE);
  private timer: NodeJS.Timeout | null = null;
  private subscription: Subscription | null = null;

  // What each request asks of the state: a download from available or failed, a restart from ready.
  private readonly downloadable: ReadonlySet<DesktopUpdate['phase']> = new Set([
    'available',
    'failed',
  ]);

  constructor(
    private readonly updater: AppUpdater,
    private readonly states: UpdateStateUtils,
    private readonly errors: ErrorUtils,
    private readonly text: TextUtils,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = this.updater.events.subscribe((event) => this.step(event));
    void this.check();
    this.timer = setInterval(() => void this.check(), UPDATE_READ_EVERY_MS);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer ?? undefined);
    this.subscription?.unsubscribe();
  }

  // A feed that does not answer says nothing: the state stays as it was. Its error's first line only
  // is logged: the updater's message goes on with the whole response, its headers and cookies.
  async check(): Promise<void> {
    await this.updater
      .check()
      .catch((error: unknown) =>
        this.logger.warn(
          `The feed was not read: ${this.text.firstLine(this.errors.messageOf(error))}`,
        ),
      );
  }

  // Download, or Try again after a failure: asked by the person, in the banner or This machine.
  async download(): Promise<boolean> {
    assertNoRefusal(this.downloadable.has(this.state.value.phase) ? null : new RunnerAppNoUpdate());
    this.step({ kind: 'download' });
    await this.updater.download().catch(() => this.step({ kind: 'failed' }));
    return this.state.value.phase === 'ready';
  }

  // Restart to update, once AppActionsService had it confirmed while sessions run: the
  // application quits and installs the version downloaded.
  install(): Promise<boolean> {
    assertNoRefusal(this.state.value.phase === 'ready' ? null : new RunnerAppNoUpdate());
    this.updater.install();
    return Promise.resolve(true);
  }

  private step(event: UpdaterEvent): void {
    this.state.next(this.states.next(this.state.value, event));
  }
}

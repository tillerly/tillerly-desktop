import { Injectable } from '@nestjs/common';
import { AppPairingService } from './app-pairing.service';
import { AppPauseService } from './pause/app-pause.service';
import { AppViewService } from './app-view.service';
import { AppReadinessService } from './readiness/app-readiness.service';
import { ConfirmationsService } from './confirmations.service';
import { Desktop } from './desktop/desktop.port';
import { RunnerCommandsService } from './runner-commands.service';
import { DASHBOARD_PATHS, SERVICE_REQUESTS, START_REQUESTS } from './runner-app.constants';
import type { AppAction, DashboardPage } from './runner-app.types';
import { AppUpdatesService } from './app-updates.service';
import { AppWordsUtils } from './utils/app-words.utils';

// What the menu and the windows ask, one handler each: the Runner started, stopped or
// restarted through its service — Stop and Restart asked first while sessions run —, the person's
// sessions paused, resumed or stopped (D204), this machine repaired once more (D205), the application
// updated, the machine paired again; the dashboard's window, one of its pages, the logs or This machine opened (D180: the
// dashboard is the application's own window, no longer the browser); the app quit, the Runner left as
// it is.
@Injectable()
export class AppActionsService {
  // Each ends with whether it did what it was asked, when it may not have — a question not confirmed
  // —, else with nothing.
  private readonly actions: Readonly<Record<AppAction, () => Promise<boolean | void>>> = {
    start: () => this.start(),
    stop: () =>
      this.confirmations.when('stop', () =>
        this.commands.service('stopping', SERVICE_REQUESTS.stop),
      ),
    restart: () =>
      this.confirmations.when('restart', () =>
        this.commands.service('restarting', SERVICE_REQUESTS.restart),
      ),
    pause: () => this.pauses.choose('finish'),
    resume: () => this.pauses.choose('start'),
    try_again: () => Promise.resolve(this.readiness.tryAgain()),
    stop_now: () => this.confirmations.when('stop_now', () => this.pauses.choose('stop')),
    download_update: () => this.updates.download(),
    retry_update: () => this.updates.download(),
    restart_to_update: () => this.confirmations.when('update', () => this.updates.install()),
    open_tillerly: () => this.openDashboard(null),
    open_runner: () => this.openPage('runner'),
    open_harness: () => this.openPage('harness'),
    open_policies: () => this.openPage('policies'),
    open_settings: () => this.openWindow(),
    show_logs: () => this.showLogs(),
    cancel_pairing: () => this.pairing.cancel(),
    pair_again: () => this.pairing.again(),
    quit: () => this.quit(),
  };

  constructor(
    private readonly views: AppViewService,
    private readonly commands: RunnerCommandsService,
    private readonly confirmations: ConfirmationsService,
    private readonly updates: AppUpdatesService,
    private readonly pairing: AppPairingService,
    private readonly desktop: Desktop,
    private readonly words: AppWordsUtils,
    private readonly pauses: AppPauseService,
    private readonly readiness: AppReadinessService,
  ) {}

  act(action: AppAction): Promise<boolean | void> {
    return this.actions[action]();
  }

  // Started when its service is installed, else installed: a Runner paired whose service is not.
  private start(): Promise<boolean> {
    const installed = this.views.current().machine.installed;
    return this.commands.service('starting', START_REQUESTS[`${installed}`]);
  }

  private openPage(page: DashboardPage): Promise<void> {
    return this.openDashboard(DASHBOARD_PATHS[page]);
  }

  // The dashboard's window, on a page of it or as it is.
  private openDashboard(path: string | null): Promise<void> {
    this.desktop.openDashboard(path);
    return Promise.resolve();
  }

  private openWindow(): Promise<void> {
    this.desktop.openWindow(this.words.t('window.title'));
    return Promise.resolve();
  }

  private async showLogs(): Promise<void> {
    await Promise.all(
      [this.views.current().machine.logs]
        .filter((logs): logs is string => logs !== null)
        .map((logs) => this.desktop.openPath(logs)),
    );
  }

  private quit(): Promise<void> {
    this.desktop.quit();
    return Promise.resolve();
  }
}

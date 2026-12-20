import { Injectable } from '@nestjs/common';
import { AppConfirmationsService } from './app-confirmations.service';
import { AppLogsService } from './app-logs.service';
import { AppPairingService } from './app-pairing.service';
import { AppPauseService } from './pause/app-pause.service';
import { AppViewService } from './app-view.service';
import { AppReadinessService } from './readiness/app-readiness.service';
import { ConfirmationsService } from './confirmations.service';
import { Desktop } from './desktop/desktop.port';
import { RunnerCommandsService } from './runner-commands.service';
import { MACHINE_PAGE } from './machine/machine.constants';
import { SERVICE_REQUESTS, START_REQUESTS } from './runner-app.constants';
import type { AppAction } from './runner-app.types';
import { AppUpdatesService } from './app-updates.service';
import { DashboardLinksUtils } from './utils/dashboard-links.utils';

// What the menu and the windows ask, one handler each: the Runner started, stopped or
// restarted through its service — Stop and Restart asked first while sessions run —, the person's
// sessions paused, resumed or stopped (D204), this machine repaired once more (D205), the application
// updated, the machine paired, or paired again; the dashboard's window — its root from a page a link
// opened —, Settings › This machine in it (D206), a Machine confirmation's window again (D220) or the
// logs opened; the app quit, the Runner left as it is.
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
    open_tillerly: () => this.openDashboard(this.links.openedFrom(this.desktop.shownPath())),
    open_machine: () => this.openDashboard(MACHINE_PAGE),
    open_confirmation: () => this.openConfirmation(),
    show_logs: () => this.logs.show(this.views.current().machine.logs),
    pair: () => this.pairing.pair(),
    cancel_pairing: () => this.pairing.cancel(),
    approve_again: () => this.pairing.tryAgain(),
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
    private readonly pauses: AppPauseService,
    private readonly readiness: AppReadinessService,
    private readonly machineConfirmations: AppConfirmationsService,
    private readonly logs: AppLogsService,
    private readonly links: DashboardLinksUtils,
  ) {}

  act(action: AppAction): Promise<boolean | void> {
    return this.actions[action]();
  }

  // Started when its service is installed, else installed: a Runner paired whose service is not.
  private start(): Promise<boolean> {
    const installed = this.views.current().machine.installed;
    return this.commands.service('starting', START_REQUESTS[`${installed}`]);
  }

  // The dashboard's window, on a page of it or as it is.
  private openDashboard(path: string | null): Promise<void> {
    this.desktop.openDashboard(path);
    return Promise.resolve();
  }

  private openConfirmation(): Promise<void> {
    this.machineConfirmations.reopen();
    return Promise.resolve();
  }

  private quit(): Promise<void> {
    this.desktop.quit();
    return Promise.resolve();
  }
}

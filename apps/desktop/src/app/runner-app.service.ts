import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { combineLatest, filter, map, type Subscription, take } from 'rxjs';
import { ErrorUtils } from '../common/utils/error.utils';
import { AppActionsService } from './app-actions.service';
import { AppIpcService } from './app-ipc.service';
import { AppLoginService } from './app-login.service';
import { AppSettingsService } from './app-settings.service';
import { AppViewService } from './app-view.service';
import { Desktop } from './desktop/desktop.port';
import { LocalApiService } from './local-api/local-api.service';
import { APP_OPTIONS } from './runner-app.constants';
import type { AppOptions, SecondInstance } from './runner-app.types';
import { DashboardLinksUtils } from './utils/dashboard-links.utils';
import { SignInTokenService } from './sign-in/sign-in-token.service';
import { TrayMenuUtils } from './utils/tray-menu.utils';

// Tillerly Desktop at its start (D157, D180): its windows' calls registered, its tray drawn from each
// view, its login agent and launchers written again.
// The dashboard's window opens at once when a person started it (from its icon, a launcher), on
// the page of the link it was opened with if any; started at login, it opens on Settings › This machine
// only when the machine must be paired. The Dock's icon — as Open Tillerly, to its root from a page a link
// opened —, a later start and a link from outside bring the dashboard's window forward.
@Injectable()
export class RunnerAppService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  private readonly subscriptions: Subscription[] = [];

  // The window at the start: at once when a member started the app, else when it must pair.
  private readonly openings: Readonly<Record<`${boolean}`, () => void>> = {
    false: () => this.desktop.openDashboard(this.pathOf(this.options.link)),
    true: () => this.openWhenPairing(),
  };

  constructor(
    private readonly desktop: Desktop,
    private readonly views: AppViewService,
    private readonly actions: AppActionsService,
    private readonly ipc: AppIpcService,
    private readonly login: AppLoginService,
    private readonly menu: TrayMenuUtils,
    private readonly errors: ErrorUtils,
    private readonly settings: AppSettingsService,
    private readonly links: DashboardLinksUtils,
    private readonly tokens: SignInTokenService,
    private readonly starts: LocalApiService,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
  ) {}

  onApplicationBootstrap(): void {
    this.ipc.register();
    this.desktop.onAction((action) => this.ipc.background(this.actions.act(action)));
    this.desktop.onSecondInstance((told) => this.startedAgain(told));
    this.desktop.onOutsideLink((link) => this.desktop.openDashboard(this.pathOf(link)));
    this.desktop.onActivate(() => this.ipc.background(this.actions.act('open_tillerly')));
    this.subscriptions.push(
      combineLatest([this.views.view, this.starts.state]).subscribe(([view, start]) =>
        this.desktop.show(view.icon, this.menu.itemsOf(view, start.phase), view.lines.phase),
      ),
    );
    this.openings[`${this.options.login}`]();
    this.sayNoKeyring();
    this.login
      .write()
      .catch((error: unknown) =>
        this.logger.warn(`The login agent was not written: ${this.errors.messageOf(error)}`),
      );
  }

  onApplicationShutdown(): void {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }

  // Started again: the control plane it names used from now on, unsaved, and the
  // dashboard's window brought forward, on the page of its link if it was given one.
  // A sign-in is its control plane's: another one named forgets it. What asks the new one before it is
  // forgotten sends no token of the first (SignInTokenService.tokenFor).
  private startedAgain(told: SecondInstance): void {
    this.useNamed(told.url);
    this.desktop.openDashboard(this.pathOf(told.link));
  }

  // Where the machine has no keyring, its page says why the person signs in at each start.
  private sayNoKeyring(): void {
    if (this.tokens.keeping.value !== 'memory') {
      return;
    }
    this.ipc.background(this.actions.act('open_machine'));
  }

  private useNamed(controlPlane: string | null): void {
    if (controlPlane === null || controlPlane === this.settings.controlPlane.value) {
      return;
    }
    this.settings.use(controlPlane);
    this.ipc.background(this.tokens.forget());
  }

  // The page an outside link opens, or none: the window as it is.
  private pathOf(link: string | null): string | null {
    return link === null ? null : this.links.outsidePathOf(link);
  }

  private openWhenPairing(): void {
    this.subscriptions.push(
      this.views.view
        .pipe(
          map((view) => view.waitsForPairing),
          filter(Boolean),
          take(1),
        )
        .subscribe(() => this.ipc.background(this.actions.act('open_machine'))),
    );
  }
}

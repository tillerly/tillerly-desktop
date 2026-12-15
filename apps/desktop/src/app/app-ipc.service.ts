import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { Subscription } from 'rxjs';
import { ErrorUtils } from '../common/utils/error.utils';
import {
  confirmationAnswerSchema,
  confirmedLineSchema,
} from '@tillerly/runner/protocol/control/control.validators';
import { AppActionsService } from './app-actions.service';
import { AppConfirmationsService } from './app-confirmations.service';
import { AppEnvironmentService } from './app-environment.service';
import { AppPairingService } from './app-pairing.service';
import { AppMutesService } from './app-mutes.service';
import { AppUpdatesService } from './app-updates.service';
import { AppViewService } from './app-view.service';
import { Desktop } from './desktop/desktop.port';
import { LocalApiService } from './local-api/local-api.service';
import { LocalSignInService } from './local-api/local-sign-in.service';
import { APP_CHANNELS, DESKTOP_CHANNELS } from './ipc.constants';
import { WINDOWS } from './runner-app.constants';
import {
  appActionSchema,
  copiedTextSchema,
  environmentChangeSchema,
  notificationMuteSchema,
} from './runner-app.validators';

// What the windows may ask, each only its own (D180): This machine's few typed calls
// (preload.ts), and the dashboard's bridge (dashboard-preload.ts): This machine opened, the update,
// this machine's API's start. Each
// payload is read with its schema before anything is done with it: the renderer is untrusted. The view
// is answered at once; an action runs on its own — its phase and its failure reach the window in the
// view —, a save is answered once done or not confirmed; a failure of the app itself is logged.
@Injectable()
export class AppIpcService implements OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  private readonly subscriptions: Subscription[] = [];

  constructor(
    private readonly desktop: Desktop,
    private readonly views: AppViewService,
    private readonly actions: AppActionsService,
    private readonly pairing: AppPairingService,
    private readonly environment: AppEnvironmentService,
    private readonly mutes: AppMutesService,
    private readonly confirmations: AppConfirmationsService,
    private readonly updates: AppUpdatesService,
    private readonly starts: LocalApiService,
    private readonly signIn: LocalSignInService,
    private readonly errors: ErrorUtils,
  ) {}

  onApplicationShutdown(): void {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }

  register(): void {
    this.desktop.handle(APP_CHANNELS.view, WINDOWS.thisMachine, () => this.views.current());
    this.desktop.handle(APP_CHANNELS.act, WINDOWS.thisMachine, (payload) =>
      this.background(this.actions.act(appActionSchema.parse(payload))),
    );
    // The control plane is the release's: Pair asks for no URL.
    this.desktop.handle(APP_CHANNELS.pair, WINDOWS.thisMachine, () =>
      this.background(this.pairing.pair()),
    );
    // Try again, once the person kept their sessions on their other machine or the pairing was refused.
    this.desktop.handle(APP_CHANNELS.approveAgain, WINDOWS.thisMachine, () =>
      this.background(this.pairing.tryAgain()),
    );
    // The dashboard's one call: This machine opened, as the tray opens it.
    this.desktop.handle(DESKTOP_CHANNELS.openThisMachine, WINDOWS.dashboard, () =>
      this.background(this.actions.act('open_settings')),
    );
    // Its update: read, then pushed at each change; Download and Restart to update asked.
    this.desktop.handle(DESKTOP_CHANNELS.update, WINDOWS.dashboard, () => this.updates.state.value);
    this.desktop.handle(DESKTOP_CHANNELS.downloadUpdate, WINDOWS.dashboard, () =>
      this.background(this.actions.act('download_update')),
    );
    this.desktop.handle(DESKTOP_CHANNELS.restartToUpdate, WINDOWS.dashboard, () =>
      this.background(this.actions.act('restart_to_update')),
    );
    this.subscriptions.push(
      this.updates.state.subscribe((update) => this.desktop.sendUpdate(update)),
    );
    // This machine's API: its start as the window is told it — held back until the person is
    // signed in (LocalSignInService) —, read, then pushed at each change; Try again and Show the copy
    // asked of a failed start.
    this.desktop.handle(DESKTOP_CHANNELS.start, WINDOWS.dashboard, () => this.signIn.shown.value);
    this.subscriptions.push(this.signIn.shown.subscribe((start) => this.desktop.sendStart(start)));
    this.desktop.handle(DESKTOP_CHANNELS.tryAgain, WINDOWS.dashboard, () =>
      this.background(this.signIn.tryAgain()),
    );
    this.desktop.handle(DESKTOP_CHANNELS.showCopy, WINDOWS.dashboard, () =>
      this.background(this.starts.showCopy()),
    );
    // Answered once saved, or not — not confirmed, or failed —: the window keeps what was typed until
    // then, and keeps it when it was not saved.
    this.desktop.handle(APP_CHANNELS.environment, WINDOWS.thisMachine, (payload) =>
      this.environment.save(environmentChangeSchema.parse(payload)).catch((error: unknown) => {
        this.logger.error(this.errors.messageOf(error));
        return false;
      }),
    );
    this.desktop.handle(APP_CHANNELS.copy, WINDOWS.thisMachine, (payload) =>
      this.desktop.copy(copiedTextSchema.parse(payload)),
    );
    this.desktop.handle(APP_CHANNELS.notifications, WINDOWS.thisMachine, (payload) =>
      this.background(this.mutes.mute(notificationMuteSchema.parse(payload))),
    );
    // Answered once the Runner took it, or not: the window offers its answers again when it did not,
    // the job still waiting.
    this.desktop.handle(APP_CHANNELS.confirmation, WINDOWS.thisMachine, (payload) =>
      this.confirmations.answer(confirmationAnswerSchema.parse(payload)).then(
        () => true,
        (error: unknown) => {
          this.logger.error(this.errors.messageOf(error));
          return false;
        },
      ),
    );
    this.desktop.handle(APP_CHANNELS.forgetConfirmation, WINDOWS.thisMachine, (payload) =>
      this.background(this.confirmations.forget(confirmedLineSchema.shape.id.parse(payload))),
    );
  }

  // A task left to run: what the app failed at is logged, never thrown at the window.
  background<T>(task: Promise<T>): void {
    task.catch((error: unknown) => this.logger.error(this.errors.messageOf(error)));
  }
}

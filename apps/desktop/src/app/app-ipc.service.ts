import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import type { Subscription } from 'rxjs';
import { ErrorUtils } from '../common/utils/error.utils';
import type { MachineAction } from '../bridge/bridge.types';
import { machineActionSchema, machineChangeSchema } from '../bridge/bridge.validators';
import {
  confirmationAnswerSchema,
  confirmedLineSchema,
} from '@tillerly/runner/protocol/control/control.validators';
import { AppActionsService } from './app-actions.service';
import { AppConfirmationsService } from './app-confirmations.service';
import { AppMutesService } from './app-mutes.service';
import { AppUpdatesService } from './app-updates.service';
import { AppViewService } from './app-view.service';
import { Desktop } from './desktop/desktop.port';
import { AppMachineChangesService } from './machine/app-machine-changes.service';
import { AppMachineService } from './machine/app-machine.service';
import { LocalApiService } from './local-api/local-api.service';
import { LocalSignInService } from './local-api/local-sign-in.service';
import { APP_CHANNELS, DESKTOP_CHANNELS } from './ipc.constants';
import { WINDOWS } from './runner-app.constants';
import type { AppView, ConfirmationView } from './runner-app.interface';
import { notificationMuteSchema } from './runner-app.validators';

// What the windows may ask, each only its own (D180): a Machine confirmation's answer (preload.ts), and the
// dashboard's bridge (dashboard-preload.ts): the person's machine, the update, this machine's API's start.
// Each payload is read with its schema before anything is done with it: the renderer is untrusted. An
// action runs on its own — its phase and its failure reach the page in the machine —, a change is answered
// once done, or not — not confirmed, refused —; a failure of the app itself is logged.
@Injectable()
export class AppIpcService implements OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  private readonly subscriptions: Subscription[] = [];

  constructor(
    private readonly desktop: Desktop,
    private readonly views: AppViewService,
    private readonly actions: AppActionsService,
    private readonly machines: AppMachineService,
    private readonly changes: AppMachineChangesService,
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
    // A Machine confirmation's window (D160): the job waiting, pushed at each change, and its answer —
    // answered once the Runner took it, or not: the window offers its answers again when it did not.
    this.desktop.handle(APP_CHANNELS.view, WINDOWS.confirmation, () =>
      this.confirmationOf(this.views.current()),
    );
    this.desktop.handle(APP_CHANNELS.confirmation, WINDOWS.confirmation, (payload) =>
      this.done(
        this.confirmations.answer(confirmationAnswerSchema.parse(payload)).then(() => true),
      ),
    );
    // The person's machine (D206): read, then pushed at each change; its actions, a change of it, a kind of
    // notification muted, a line it confirmed removed.
    this.desktop.handle(
      DESKTOP_CHANNELS.machine,
      WINDOWS.dashboard,
      () => this.machines.machine.value,
    );
    this.subscriptions.push(
      this.views.view.subscribe((view) => this.desktop.sendConfirmation(this.confirmationOf(view))),
      this.machines.machine.subscribe((machine) => this.desktop.sendMachine(machine)),
    );
    this.desktop.handle(DESKTOP_CHANNELS.actOnMachine, WINDOWS.dashboard, (payload) =>
      this.background(this.actOffered(machineActionSchema.parse(payload))),
    );
    this.desktop.handle(DESKTOP_CHANNELS.changeMachine, WINDOWS.dashboard, (payload) =>
      this.done(this.changes.change(machineChangeSchema.parse(payload))),
    );
    this.desktop.handle(DESKTOP_CHANNELS.muteNotification, WINDOWS.dashboard, (payload) =>
      this.background(this.mutes.mute(notificationMuteSchema.parse(payload))),
    );
    this.desktop.handle(DESKTOP_CHANNELS.forgetConfirmation, WINDOWS.dashboard, (payload) =>
      this.background(this.confirmations.forget(confirmedLineSchema.shape.id.parse(payload))),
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
  }

  // A task left to run: what the app failed at is logged, never thrown at the window.
  background<T>(task: Promise<T>): void {
    task.catch((error: unknown) => this.logger.error(this.errors.messageOf(error)));
  }

  // Whether a task was done: one the app failed at was not, and is logged.
  // An action the page asks of the machine, done only while the machine offers it: a page that asks
  // for another (a window brought forward at a moment it chooses, a command not offered) is answered
  // nothing.
  private actOffered(action: MachineAction): Promise<boolean | void> {
    if (!this.machines.machine.value.actions.includes(action)) return Promise.resolve(false);
    return this.actions.act(action);
  }

  private done(task: Promise<boolean>): Promise<boolean> {
    return task.catch((error: unknown) => {
      this.logger.error(this.errors.messageOf(error));
      return false;
    });
  }

  private confirmationOf(view: AppView): ConfirmationView {
    return { asking: view.asking, asksAgain: view.machine.asksAgain };
  }
}

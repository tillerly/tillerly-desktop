import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { hostname } from 'node:os';
import { BehaviorSubject, combineLatest, distinctUntilChanged, map, type Subscription } from 'rxjs';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { AppLogsService } from './app-logs.service';
import { AppMutesService } from './app-mutes.service';
import { AppApprovalService } from './approval/app-approval.service';
import { AppPauseService } from './pause/app-pause.service';
import { AppReadinessService } from './readiness/app-readiness.service';
import { SignInTokenService } from './sign-in/sign-in-token.service';
import { AppSettingsService } from './app-settings.service';
import { AppUpdatesService } from './app-updates.service';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { RunnerCommandsService } from './runner-commands.service';
import type { AppIdentity, AppView } from './runner-app.interface';
import { ServiceReportService } from './service-report.service';
import { AppViewUtils } from './utils/app-view.utils';

// What the Runner app shows now (D157): the view of what it knows — the Runner on its socket, its
// service, the command under way, the newer version, the last failure, the control plane, the
// member's notification mutes, whether their sessions are paused (D204), where this machine is (D205), the desktop sign-in and the approval of its pairing (D180), whether its logs did not open —, built
// again at each change; one that says nothing new is not told.
@Injectable()
export class AppViewService implements OnApplicationShutdown {
  readonly view: BehaviorSubject<AppView>;
  private readonly subscription: Subscription;

  constructor(
    socket: RunnerSocket,
    reports: ServiceReportService,
    commands: RunnerCommandsService,
    updates: AppUpdatesService,
    settings: AppSettingsService,
    mutes: AppMutesService,
    tokens: SignInTokenService,
    approval: AppApprovalService,
    pauses: AppPauseService,
    readiness: AppReadinessService,
    logs: AppLogsService,
    views: AppViewUtils,
    @Inject(RUNNER_CONFIG) config: RunnerConfig,
  ) {
    const identity: AppIdentity = {
      name: hostname(),
      version: config.version,
      dataDir: config.dataDir,
    };
    const facts = () => ({
      status: null,
      service: reports.report.value,
      busy: commands.busy.value,
      update: updates.state.value,
      failure: commands.failure.value,
      controlPlane: settings.controlPlane.value,
      here: settings.thisMachine(),
      readiness: readiness.phase.value,
      paused: pauses.paused.value,
      mutes: mutes.mutes.value,
      signIn: {
        signedIn: tokens.token() !== null,
        keeping: tokens.keeping.value,
        approval: approval.phase.value,
        otherMachine: approval.details.value.otherMachine,
        reason: approval.details.value.reason,
      },
      logsNotOpened: logs.notOpened.value,
    });
    this.view = new BehaviorSubject(views.viewOf(facts(), identity));
    this.subscription = combineLatest([
      socket.status,
      reports.report,
      commands.busy,
      updates.state,
      commands.failure,
      settings.controlPlane,
      mutes.mutes,
      tokens.signedIn,
      approval.phase,
      approval.details,
      tokens.keeping,
      pauses.paused,
      readiness.phase,
      logs.notOpened,
    ])
      .pipe(
        map(
          ([
            status,
            service,
            busy,
            update,
            failure,
            controlPlane,
            muted,
            signedIn,
            phase,
            details,
            keeping,
            paused,
            ready,
            notOpened,
          ]) =>
            views.viewOf(
              {
                status,
                service,
                busy,
                update,
                failure,
                controlPlane,
                here: settings.thisMachine(),
                readiness: ready,
                paused,
                mutes: muted,
                signIn: {
                  signedIn,
                  keeping,
                  approval: phase,
                  otherMachine: details.otherMachine,
                  reason: details.reason,
                },
                logsNotOpened: notOpened,
              },
              identity,
            ),
        ),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe((view) => this.view.next(view));
  }

  current(): AppView {
    return this.view.value;
  }

  onApplicationShutdown(): void {
    this.subscription.unsubscribe();
  }
}

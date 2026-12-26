import { type DynamicModule, Module } from '@nestjs/common';
import { join } from 'node:path';
import { RUNNER_HOST } from '../config/config.constants';
import { loadRunnerHost } from '../config/runner-config';
import { ApiCommandsModule } from '../service/api/api-commands.module';
import { ServiceModule } from '../service/service.module';
import { CommandServiceCommands } from './service-commands/command-service-commands.adapter';
import { InProcessServiceCommands } from './service-commands/in-process-service-commands.adapter';
import { ServiceCommands } from './service-commands/service-commands.port';
import { AppApprovalService } from './approval/app-approval.service';
import { AppPauseService } from './pause/app-pause.service';
import { PauseAnswersUtils } from './pause/utils/pause-answers.utils';
import { AppReadinessService } from './readiness/app-readiness.service';
import { AppRepairService } from './readiness/app-repair.service';
import { ReadinessRulesUtils } from './readiness/utils/readiness-rules.utils';
import { AppAutoPairingService } from './app-auto-pairing.service';
import { ApprovalRulesUtils } from './approval/utils/approval-rules.utils';
import { AppNetwork } from './dashboard/app-network.port';
import { BundleDashboardSource } from './dashboard/bundle-dashboard-source.adapter';
import { ControlPlaneForwarder } from './dashboard/control-plane-forwarder.service';
import { DashboardProtocolService } from './dashboard/dashboard-protocol.service';
import { DashboardSource } from './dashboard/dashboard-source.port';
import { ElectronNetwork } from './dashboard/electron-network.adapter';
import { ViteDashboardSource } from './dashboard/vite-dashboard-source.adapter';
import { ContentPolicyUtils } from './dashboard/utils/content-policy.utils';
import { DashboardFilesUtils } from './dashboard/utils/dashboard-files.utils';
import { ForwardedHeadersUtils } from './dashboard/utils/forwarded-headers.utils';
import { SignInEventsUtils } from './dashboard/utils/sign-in-events.utils';
import { ElectronKeychain } from './sign-in/electron-keychain.adapter';
import { Keychain } from './sign-in/keychain.port';
import { TestKeychain } from './sign-in/test-keychain.adapter';
import { SignInTokenService } from './sign-in/sign-in-token.service';
import { DashboardLinksUtils } from './utils/dashboard-links.utils';
import { RunnerCommonModule } from '../common/runner-common.module';
import { RunnerConfigModule } from '../config/config.module';
import { AppActionsService } from './app-actions.service';
import { AppLogsService } from './app-logs.service';
import { AppMachineChangesService } from './machine/app-machine-changes.service';
import { AppMachineSettingsService } from './machine/app-machine-settings.service';
import { AppMachineService } from './machine/app-machine.service';
import { DesktopMachineUtils } from './machine/utils/desktop-machine.utils';
import { LinkFolderUtils } from './machine/utils/link-folder.utils';
import { MachineChangeUtils } from './machine/utils/machine-change.utils';
import { AppIpcService } from './app-ipc.service';
import { AppLoginService } from './app-login.service';
import { AppPairingService } from './app-pairing.service';
import { AppMutesService } from './app-mutes.service';
import { AppSettingsService } from './app-settings.service';
import { AppUpdatesService } from './app-updates.service';
import { AppTranslationService } from './app-translation.service';
import { AppViewService } from './app-view.service';
import { ConfirmationsService } from './confirmations.service';
import { RunnerCredentialsUtils } from '../control-plane/utils/runner-credentials.utils';
import { HttpRunnerSocket } from './control-socket/http-runner-socket.adapter';
import { SseParserUtils } from '../control-plane/utils/sse-parser.utils';
import { AppNotificationsService } from './app-notifications.service';
import { AppConfirmationsService } from './app-confirmations.service';
import { HttpNotificationMutes } from './notifications/http-notification-mutes.adapter';
import { NotificationMutesStore } from './notifications/notification-mutes.port';
import { HttpNotificationsStream } from './notifications/http-notifications-stream.adapter';
import { NotificationsStream } from './notifications/notifications-stream.port';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { Desktop } from './desktop/desktop.port';
import { ElectronDesktop } from './desktop/electron-desktop.adapter';
import { AppServiceFollowService } from './app-service-follow.service';
import { AppImageLoginItems } from './login/appimage-login-items.adapter';
import { ElectronLoginItems } from './login/electron-login-items.adapter';
import { LaunchdLoginItems } from './login/launchd-login-items.adapter';
import { LoginItemsRegistry } from './login/login-items.registry';
import type { LoginItems } from './login/login-items.port';
import { XdgLoginItems } from './login/xdg-login-items.adapter';
import { LoginFilesUtils } from './utils/login-files.utils';
import { ServiceFollowUtils } from './utils/service-follow.utils';
import { NodeRunnerCli } from './runner-cli/node-runner-cli.adapter';
import { RunnerCli } from './runner-cli/runner-cli.port';
import { RunnerAppService } from './runner-app.service';
import { RunnerCommandsService } from './runner-commands.service';
import { AppUpdater } from './updater/app-updater.port';
import { ElectronAppUpdater } from './updater/electron-app-updater.adapter';
import { UpdateStateUtils } from './utils/update-state.utils';
import {
  APP_BUNDLE,
  APP_ENVIRONMENT,
  APP_OPTIONS,
  DASHBOARD_ROOT,
  LOGIN_ITEMS_LIST,
  RELEASE_FILE,
} from './runner-app.constants';
import type { AppEnvironment, AppOptions } from './runner-app.types';
import { ServiceReportService } from './service-report.service';
import { AppViewUtils } from './utils/app-view.utils';
import { AppWordsUtils } from './utils/app-words.utils';
import { ConfirmationUtils } from './utils/confirmation.utils';
import { RunnerCommandUtils } from './utils/runner-command.utils';
import { SseUtils } from './utils/sse.utils';
import { TrayMenuUtils } from './utils/tray-menu.utils';
import { MachineLogsUtils } from './utils/machine-logs.utils';
import { NotificationMutesUtils } from './utils/notification-mutes.utils';
import { FileLocalSecret } from './local-api/file-local-secret.adapter';
import { KeyringLocalSecret } from './local-api/keyring-local-secret.adapter';
import { TEST_KEYCHAIN_VARIABLE } from './local-api/local-api.constants';
import { LocalApiService } from './local-api/local-api.service';
import type { LocalSecretKind } from './local-api/local-api.types';
import { LocalSecretStore } from './local-api/local-secret.port';
import { LocalSignInService } from './local-api/local-sign-in.service';
import { LocalApiRulesUtils } from './local-api/utils/local-api-rules.utils';
import { LocalSecretChoiceUtils } from './local-api/utils/local-secret-choice.utils';

// Where the local secret is read, by its kind: the system's keychain, or the
// end-to-end tests' file TILLERLY_TEST_KEYCHAIN names.
const LOCAL_SECRETS: Readonly<Record<LocalSecretKind, (testKeychain: string) => LocalSecretStore>> =
  {
    system: () => new KeyringLocalSecret(),
    test_file: (testKeychain) => new FileLocalSecret(testKeychain),
  };

// Where the desktop sign-in's key is kept, by the same choice: the system's keychain, or the end-to-end
// tests', a machine with a keyring whatever the machine, its ciphertext still the system's.
const SIGN_IN_KEYCHAINS: Readonly<Record<LocalSecretKind, (system: Keychain) => Keychain>> = {
  system: (system) => system,
  test_file: (system) => new TestKeychain(system),
};

// Tillerly Desktop (D157, D180): its main process, in Electron. It holds no pairing and runs no
// session: it starts on this machine's API — its service installed, started and followed,
// the person signed in with the local secret —, serves the dashboard on its own scheme and forwards its
// /api to the control plane with the desktop sign-in's token, which it keeps; it reads the Runner's state on its control socket,
// writes and drives the services of the user itself (D200), pairs the Runner through its command and
// approves it, and draws its tray and two windows. Electron, its network and keychain, the Runner's
// command, the services, the socket and the updater (D181) are behind ports, each with its one adapter
// here; the dashboard's files come from the bundle,
// or from Vite's server in development (DASHBOARD_SOURCES).
@Module({
  imports: [RunnerCommonModule, RunnerConfigModule, ServiceModule, ApiCommandsModule],
  providers: [
    { provide: Desktop, useClass: ElectronDesktop },
    { provide: RunnerCli, useClass: NodeRunnerCli },
    // The services of the user, written in this process (D200), from the machine and the process.
    { provide: RUNNER_HOST, useFactory: loadRunnerHost },
    // The services of the Runner the end-to-end tests stand in, when the application is not installed
    // and they name it (TestRunnerUtils): its own commands, never launchd nor systemd.
    InProcessServiceCommands,
    CommandServiceCommands,
    {
      provide: ServiceCommands,
      inject: [APP_OPTIONS, InProcessServiceCommands, CommandServiceCommands],
      useFactory: (
        options: AppOptions,
        inProcess: InProcessServiceCommands,
        command: CommandServiceCommands,
      ): ServiceCommands => (options.testRunner === null ? inProcess : command),
    },
    { provide: RunnerSocket, useClass: HttpRunnerSocket },
    { provide: AppUpdater, useClass: ElectronAppUpdater },
    { provide: NotificationsStream, useClass: HttpNotificationsStream },
    { provide: NotificationMutesStore, useClass: HttpNotificationMutes },
    ElectronKeychain,
    LocalSecretChoiceUtils,
    {
      provide: Keychain,
      inject: [APP_OPTIONS, APP_ENVIRONMENT, LocalSecretChoiceUtils, ElectronKeychain],
      useFactory: (
        options: AppOptions,
        environment: AppEnvironment,
        choice: LocalSecretChoiceUtils,
        system: ElectronKeychain,
      ): Keychain =>
        SIGN_IN_KEYCHAINS[
          choice.kindOf({
            packaged: options.packaged,
            testKeychain: environment[TEST_KEYCHAIN_VARIABLE] ?? null,
          })
        ](system),
    },
    {
      provide: LocalSecretStore,
      inject: [APP_OPTIONS, APP_ENVIRONMENT, LocalSecretChoiceUtils],
      useFactory: (
        options: AppOptions,
        environment: AppEnvironment,
        choice: LocalSecretChoiceUtils,
      ): LocalSecretStore => {
        const testKeychain = environment[TEST_KEYCHAIN_VARIABLE] ?? null;
        return LOCAL_SECRETS[choice.kindOf({ packaged: options.packaged, testKeychain })](
          testKeychain ?? '',
        );
      },
    },
    { provide: AppNetwork, useClass: ElectronNetwork },
    { provide: DASHBOARD_ROOT, useValue: join(__dirname, APP_BUNDLE.dashboard) },
    { provide: RELEASE_FILE, useValue: join(__dirname, APP_BUNDLE.release) },
    BundleDashboardSource,
    ViteDashboardSource,
    {
      provide: DashboardSource,
      inject: [APP_OPTIONS, BundleDashboardSource, ViteDashboardSource],
      useFactory: (options: AppOptions, bundle: DashboardSource, vite: DashboardSource) =>
        ({ true: vite, false: bundle })[`${options.dashboardServer !== null}`],
    },
    // Its login items: started from the repository, launchd's and XDG's; installed, Electron's login
    // item and the AppImage's entries.
    LoginFilesUtils,
    LaunchdLoginItems,
    XdgLoginItems,
    ElectronLoginItems,
    AppImageLoginItems,
    {
      provide: LOGIN_ITEMS_LIST,
      useFactory: (...items: LoginItems[]): LoginItems[] => items,
      inject: [LaunchdLoginItems, XdgLoginItems, ElectronLoginItems, AppImageLoginItems],
    },
    LoginItemsRegistry,
    ApprovalRulesUtils,
    ContentPolicyUtils,
    DashboardFilesUtils,
    DashboardLinksUtils,
    ForwardedHeadersUtils,
    SignInEventsUtils,
    SignInTokenService,
    ControlPlaneForwarder,
    DashboardProtocolService,
    AppApprovalService,
    PauseAnswersUtils,
    AppPauseService,
    AppAutoPairingService,
    ReadinessRulesUtils,
    AppReadinessService,
    AppRepairService,
    AppViewUtils,
    AppWordsUtils,
    ConfirmationUtils,
    RunnerCommandUtils,
    RunnerCredentialsUtils,
    SseUtils,
    SseParserUtils,
    TrayMenuUtils,
    MachineLogsUtils,
    NotificationMutesUtils,
    AppSettingsService,
    LocalApiRulesUtils,
    LocalApiService,
    LocalSignInService,
    AppMutesService,
    ServiceReportService,
    RunnerCommandsService,
    UpdateStateUtils,
    AppUpdatesService,
    AppTranslationService,
    AppViewService,
    ConfirmationsService,
    AppLoginService,
    ServiceFollowUtils,
    AppServiceFollowService,
    AppPairingService,
    MachineChangeUtils,
    LinkFolderUtils,
    DesktopMachineUtils,
    AppMachineSettingsService,
    AppMachineChangesService,
    AppMachineService,
    AppActionsService,
    AppLogsService,
    AppIpcService,
    AppNotificationsService,
    AppConfirmationsService,
    RunnerAppService,
  ],
})
export class RunnerAppModule {
  static startedWith(options: AppOptions, environment: AppEnvironment): DynamicModule {
    return {
      module: RunnerAppModule,
      providers: [
        { provide: APP_OPTIONS, useValue: options },
        { provide: APP_ENVIRONMENT, useValue: environment },
      ],
    };
  }
}

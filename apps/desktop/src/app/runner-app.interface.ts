import type { ServiceCommand, ServiceReport } from '../service/service.types';
import type { MutableNotificationKind } from '@tillerly/contracts/notifications/notifications.types';
import type {
  ConfirmationAnswer,
  ConfirmationAsked,
  ConfirmedLine,
  RunnerPairingStatus,
  RunnerSessionStatus,
  RunnerStatus,
} from '@tillerly/runner/protocol/control/control.types';
import type {
  DesktopMachine,
  DesktopStart,
  DesktopUpdate,
  MachineAction,
  MachineChange,
  MachineFailure,
  MachineMute,
} from '../bridge/bridge.types';
import type { ApprovalPhase } from './approval/approval.types';
import type { Readiness } from './readiness/readiness.types';
import type { SignInKeeping } from './sign-in/sign-in.types';

import type {
  AppAction,
  AppBusy,
  OfferedAction,
  PauseAction,
  AppPhase,
  PairingNotice,
  ControlPlaneSource,
  MutesProblem,
  PairingEnd,
  TrayIcon,
} from './runner-app.types';

// A command of the Runner refused, as the Runner app says it: the last lines it said, and the
// command a member runs in a terminal to try it themselves, when there is one.
export interface AppFailure {
  said: string;
  command: string | null;
}

// What the Runner app's view is made of (AppViewUtils): what the Runner tells on its socket (null
// while none listens), its service and pairing as `service status --json` says them (null until
// read), the app's command under way, the newer version the registry has, the last failure, and the
// control plane it pairs with.
export interface AppFacts {
  status: RunnerStatus | null;
  service: ServiceReport | null;
  busy: AppBusy | null;
  // Tillerly Desktop's update, as its updater says it.
  update: DesktopUpdate;
  failure: AppFailure | null;
  controlPlane: string | null;
  // Whether the control plane is this machine's own API, and then where this machine is (D205).
  here: boolean;
  readiness: Readiness;
  // Whether the person's sessions are paused (D204); null while not known: nobody signed in, the API
  // not read yet.
  paused: boolean | null;
  mutes: MutesView;
  signIn: SignInFacts;
  // What the system said when it could not open the logs the last time they were asked; none since
  // they opened.
  logsNotOpened: string | null;
}

// What the app knows of the desktop sign-in and the pairing it approves (D180): whether the
// person is signed in, where the token is kept — in memory only where the machine has no keyring
// (basic_text) —, where the approval of this machine's Runner is, the machine the person kept their
// sessions on, and the control plane's reason for a refusal.
export interface SignInFacts {
  signedIn: boolean;
  keeping: SignInKeeping;
  approval: ApprovalPhase;
  otherMachine: string | null;
  reason: string | null;
}

// The same, as This machine shows it: the line its pairing says (PairingNotice), with the other machine
// and the reason it names, none when the control plane did not answer.
export interface SignInView {
  signedIn: boolean;
  keeping: SignInKeeping;
  approval: ApprovalPhase;
  notice: PairingNotice | null;
  otherMachine: string | null;
  reason: string | null;
}

// One rule of the line This machine's pairing says: when it holds, the line.
export interface PairingNoticeRule {
  holds: (signIn: SignInFacts, phase: AppPhase) => boolean;
  notice: PairingNotice;
}

// Who the app is on this machine: the machine's name (the Runner's: not renamed), the package's
// version, the data directory.
export interface AppIdentity {
  name: string;
  version: string;
  dataDir: string;
}

// This machine, as the menu and the dashboard's page read it: whether its service is installed, its data
// directory, when it was paired, whether a pairing was forgotten there, where its service's logs are —
// a file, or the command that reads them — and whether they did not open the last time, and whether what
// it had confirmed is asked again: a new pairing keeps none of it (D160, D205).
export interface MachineView {
  installed: boolean;
  dataDir: string;
  pairedAt: string | null;
  pairingForgotten: boolean;
  logs: string | null;
  logsNotOpened: string | null;
  asksAgain: boolean;
}

// The lines that say the state, written once for the menu and the window (AppWordsUtils): the phase,
// where it is paired with its version, its sessions by the keys of their tickets.
export interface StateLines {
  phase: string;
  where: string | null;
  sessions: string | null;
  // Why this machine can't run sessions, once it failed (D205).
  why: string | null;
  // Tillerly Desktop's update in its words: available, downloading, ready, or a download failed.
  update: string | null;
}

// What the menu and the window show, built in the main process: the window decides
// nothing. Variables by their names only; a value never leaves the main process.
export interface AppView {
  phase: AppPhase;
  lines: StateLines;
  // Why this machine can't run sessions, once it failed (D205).
  why: MachineFailure | null;
  // Whether the machine must be paired first.
  waitsForPairing: boolean;
  icon: TrayIcon;
  // A command of the app under way: the window asks for no other until it ends (one at a time).
  busy: boolean;
  name: string;
  controlPlane: string | null;
  host: string | null;
  // Whether the control plane is this machine's own API: nothing of a pairing is then shown (D205).
  here: boolean;
  // Whether the application pairs this machine by itself now, once the person is signed in (D180).
  pairsItself: boolean;
  version: string;
  sessions: RunnerSessionStatus[];
  update: DesktopUpdate;
  offered: OfferedAction[];
  // What the tray offers of the person's sessions (D204).
  pauseOffered: PauseAction[];
  pairing: RunnerPairingStatus | null;
  failure: AppFailure | null;
  machine: MachineView;
  variables: string[];
  // The member's notification mutes, as their control plane keeps them (D161).
  mutes: MutesView;
  // The first job waiting for its machine's confirmation, which the window shows over any screen, and
  // the lines it confirmed (D160).
  asking: ConfirmationAsked | null;
  // How many jobs wait for it: the tray and the page open its window again while one does (D220).
  confirmationsWaiting: number;
  confirmed: ConfirmedLine[];
  // The desktop sign-in and the approval of this machine's Runner (D180).
  signIn: SignInView;
}

// One item of the tray's menu (TrayMenuUtils), every field written: a line of text, an action, a
// separator, or a submenu of items.
export interface MenuItemSpec {
  kind: 'text' | 'action' | 'separator' | 'submenu';
  label: string;
  action: AppAction | null;
  enabled: boolean;
  items: MenuItemSpec[];
}

// A question asked before an action: its title, what follows, and the button that does it.
export interface Question {
  title: string;
  detail: string;
  confirm: string;
  cancel: string;
}

// A command of the Runner as it ended: whether it did, and what it said.
export interface CommandResult {
  ok: boolean;
  said: string;
}

// A variable the window sets on the Runner's service, with its value.
export interface EnvironmentVariable {
  name: string;
  value: string;
}

// A command of the Runner's service as the application runs it (D200): its verb, the variables it
// sets with their values and those it removes — env's, empty for the others.
export interface RunnerServiceRequest {
  command: ServiceCommand;
  set: readonly EnvironmentVariable[];
  unset: readonly string[];
}

// The Runner started in a terminal's mode to be paired: stopped as Ctrl+C stops it, and what it
// said when it ended.
export interface PairingRun {
  ended: Promise<CommandResult>;
  stop(): Promise<void>;
}

// A pairing as it ended, with what the Runner said when it ended first.
export interface PairingOutcome {
  end: PairingEnd;
  result: CommandResult;
}

// What the window of a Machine confirmation shows (D160): the first job waiting for its machine's answer,
// and whether what the machine had confirmed is asked again, as it was set up again since (D205).
export interface ConfirmationView {
  asking: ConfirmationAsked | null;
  asksAgain: boolean;
}

// What that window may call (preload.ts), typed for it: what it shows, and the person's answer.
export interface RunnerAppBridge {
  view(): Promise<ConfirmationView>;
  onView(listener: (view: ConfirmationView) => void): () => void;
  // The window brought in front again by the main process (the tray, the dashboard's notice, a page
  // that asked): whatever click lands next was meant for the window the person left.
  onShown(listener: () => void): () => void;
  // The member's answer to the job waiting for its machine's confirmation, every line at once:
  // whether its Runner took it.
  answerConfirmation(answer: ConfirmationAnswer): Promise<boolean>;
}

// What the dashboard's window may call (dashboard-preload.ts, D180), the dashboard's lib/desktop declaring
// the same.
export interface TillerlyDesktopBridge {
  // The person's machine (D206): told now and at each change, until the call it returns; an action of it,
  // a change of it — whether it was done: not confirmed, or refused, it was not —, a kind of notification
  // muted or shown again, and a line it confirmed removed.
  onMachine(listener: (machine: DesktopMachine) => void): () => void;
  actOnMachine(action: MachineAction): void;
  changeMachine(change: MachineChange): Promise<boolean>;
  muteNotification(change: MachineMute): void;
  forgetConfirmation(id: string): void;
  // Its update: the listener told the state now and at each change, until the call it returns.
  onUpdate(listener: (update: DesktopUpdate) => void): () => void;
  downloadUpdate(): void;
  restartToUpdate(): void;
  // This machine's API (D184): its start told now and at each change, until the call
  // it returns; Try again, and the copy shown in the system's file manager, once its start failed.
  onStart(listener: (start: DesktopStart) => void): () => void;
  tryAgain(): void;
  showCopy(): void;
}

// A notification's words (D158), from the app's bundle.
export interface NotificationWords {
  title: string;
  body: string;
}

// A notification of the system: its words, and the page of the dashboard's window a click on it opens
// (D180).
export interface DesktopNotification {
  title: string;
  body: string;
  path: string;
}

// What the login agent and the launchers start: the application's binary on its main process's
// bundle, the variables it records — where Node and the harness are found, the language, the data
// directory —, and where the bundle keeps the icons.
export interface LoginProgram {
  node: string;
  script: string;
  environment: Record<string, string>;
  assetsDir: string;
}

// What says whether the end-to-end tests stand in a Runner (TestRunnerUtils): whether the
// application is installed, and its environment.
export interface TestRunnerFacts {
  packaged: boolean;
  environment: Readonly<Record<string, string | undefined>>;
}

// What the application's main process knows of itself at its start (AppRuntimeUtils): its binary,
// the folder of its bundles (D200), and its environment.
export interface AppStartFacts {
  execPath: string;
  bundleDir: string;
  environment: Readonly<Record<string, string | undefined>>;
}

// The Runner the application drives: the binary that runs it as Node, and its script.
export interface RunnerProgram {
  node: string;
  script: string;
}

// What the AppImage's main process runs as the service: its own binary as Node on the Runner.
export interface ServiceChild {
  file: string;
  args: string[];
  env: Record<string, string>;
}

// One condition of the service written again at the application's start (ServiceFollowUtils).
export interface ServiceFollowRule {
  holds: (packaged: boolean, report: ServiceReport) => boolean;
}

// A desktop entry of Linux (LoginFilesUtils): the autostart one, or the applications' menu's.
export interface DesktopEntry {
  args: string[];
  autostart: boolean;
}

// What the view's state is said from (AppViewUtils): the phase said and the one the Runner is in, the
// machine's name, its control plane and host, the version, the sessions it runs, whether the person
// paused them while it is online (D204), and why it can't run sessions (D205).
export interface StateFacts {
  phase: AppPhase;
  runner: AppPhase;
  name: string;
  controlPlane: string | null;
  host: string | null;
  version: string;
  sessions: RunnerSessionStatus[];
  update: DesktopUpdate;
  paused: boolean;
  why: MachineFailure | null;
}

// The Machine confirmations as the Runner tells them (D160): the first job waiting, how many wait, and
// the lines confirmed.
export interface ConfirmationsState {
  asking: ConfirmationAsked | null;
  waiting: number;
  confirmed: ConfirmedLine[];
}

// One rule of the view's phase (AppViewUtils): when it holds, the phase it says.
export interface PhaseRule {
  holds: (facts: AppFacts) => boolean;
  phase: AppPhase;
}

// One rule of why this machine can't run sessions (D205): when it holds, the failure.
export interface WhyRule {
  holds: (facts: AppFacts) => boolean;
  kind: MachineFailure['kind'];
}

// One rule of the phase a service says, with no Runner on its socket.
export interface ServicePhaseRule {
  holds: (service: ServiceReport) => boolean;
  phase: AppPhase;
}

// Server-sent events read from a text (SseUtils): the data of the whole events of a name, and the text
// left for the next chunk.
export interface SseRead {
  data: string[];
  rest: string;
}

// The member's notification mutes as the window's Notifications shows them (D161): the kinds muted,
// null until their control plane answered a read; why they cannot be read or were not changed, if so.
export interface MutesView {
  muted: MutableNotificationKind[] | null;
  problem: MutesProblem | null;
}

// What chooses the control plane at the start (AppSettingsService, D184): the
// URL --url gave, whether the application is installed, whether this machine's API kept its URL in
// the application's folder, the control plane of the release and the one an earlier version saved.
export interface ControlPlaneFacts {
  given: string | null;
  packaged: boolean;
  endpointKept: boolean;
  release: string | null;
  saved: string | null;
}

// A row of the control plane's choice: the source of the first row that holds, and its URL — none yet
// for this machine, whose API's URL is known once it answers.
export interface ControlPlaneRule {
  holds: (facts: ControlPlaneFacts) => boolean;
  source: ControlPlaneSource;
  url: (facts: ControlPlaneFacts) => string | null;
}

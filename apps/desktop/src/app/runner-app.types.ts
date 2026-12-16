import type { z } from 'zod';
import type { RunnerConnection } from '@tillerly/runner/protocol/control/control.types';
import type { DesktopStart, DesktopUpdate } from '../bridge/bridge.types';
import type { AppView } from './runner-app.interface';
import type {
  appActionSchema,
  appOptionsSchema,
  dashboardPageSchema,
  environmentChangeSchema,
  notificationMuteSchema,
  secondInstanceSchema,
} from './runner-app.validators';

// What the Runner app does on its own while it runs a command of the Runner (D157): the phase it says
// until the command answers.
export type AppBusy = 'starting' | 'stopping' | 'restarting' | 'saving' | 'pairing' | 'unpairing';

// Where the Runner is, as the Runner app says it: what the Runner tells on its control socket, a
// service stopped until start, or the app's own command under way; and, with this machine's own API
// (D205), getting ready or failed, in place of what only a Runner to run would say.
export type AppPhase = RunnerConnection | 'stopped' | AppBusy | 'getting_ready' | 'failed';

// What the menu and the window may ask: the Runner stopped, started, restarted or
// updated, a page of the dashboard or the logs opened, the pairing followed or made again.
export type AppAction = z.infer<typeof appActionSchema>;

// The Runner's own actions the menu and the window's state bar offer, and what a machine that failed
// does (D205).
export type OfferedAction =
  | 'start'
  | 'stop'
  | 'restart'
  | 'try_again'
  | 'show_logs'
  | 'download_update'
  | 'retry_update'
  | 'restart_to_update';

// What the menu offers of the person's sessions (D204): Pause or Resume, and Stop now while some run.
export type PauseAction = 'pause' | 'resume' | 'stop_now';

// What Tillerly Desktop's updater tells (electron-updater, D181), and the download asked: the
// steps of an update's state machine (UPDATE_TRANSITIONS).
export type UpdaterEvent =
  | { kind: 'available'; version: string }
  | { kind: 'none' }
  | { kind: 'download' }
  | { kind: 'progress'; percent: number }
  | { kind: 'downloaded'; version: string }
  | { kind: 'failed' };

export type UpdateStep = UpdaterEvent['kind'];

// The actions asked first while sessions run, and Pair again… always.
export type ConfirmedAction = 'stop' | 'stop_now' | 'restart' | 'update' | 'save' | 'pair_again';

// The pages of the dashboard the menu opens (one fact, one place).
export type DashboardPage = z.infer<typeof dashboardPageSchema>;

// What the window shows: the pairing, or Settings of this machine.
export type AppScreen = 'pairing' | 'settings' | 'confirm';

// The tray's mark of the state: filled online, hollow connecting, struck stopped, a problem's
// for offline, not paired and revoked.
export type TrayIcon = 'online' | 'connecting' | 'stopped' | 'problem';

// The environment the app was started in, read once by its entry (main.ts): the commands of the Runner
// it runs get a few of its variables (CHILD_VARIABLES), and its login agent records some of them.
export type AppEnvironment = Readonly<Record<string, string | undefined>>;

// What a call of the window is answered: the view, whether a save was done, or nothing.
export type IpcAnswer = AppView | DesktopUpdate | DesktopStart | boolean | void;

// What Tillerly Desktop was started with, and in what (main.ts).
export type AppOptions = z.infer<typeof appOptionsSchema>;

// The variables of the sessions' environment changed in the window: set to a value typed, or
// removed.
export type EnvironmentChange = z.infer<typeof environmentChangeSchema>;

// How a pairing the app led ended: paired, cancelled from the window, or the Runner ended first —
// its --url refused, the control plane unreachable.
export type PairingEnd = 'paired' | 'cancelled' | 'ended';

// A kind of notification muted or shown again.
export type NotificationMute = z.infer<typeof notificationMuteSchema>;

// Why the window's Notifications cannot show or change the member's mutes (D161): the machine is not
// paired, the control plane did not answer their read, or did not take a change.
export type MutesProblem = 'not_paired' | 'unreachable' | 'not_saved';

// The application's two windows (D180): the dashboard, the main one, and This machine, the Runner
// app's window. A call of a window is answered only to that window.
export type AppWindow = 'dashboard' | 'this_machine';

// What a later start of the application told the one that runs: a control plane, a link.
export type SecondInstance = z.infer<typeof secondInstanceSchema>;

// The line This machine's pairing says (D180): sign in first, pairing under way, the person kept
// their sessions on their other machine, or the control plane refused the pairing.
export type PairingNotice = 'sign_in' | 'pairing' | 'declined' | 'refused';

// Where the control plane comes from (D184): --url, this machine's API, the
// release's build, an app.json an earlier version saved, or nowhere yet.
export type ControlPlaneSource = 'given' | 'this_machine' | 'release' | 'saved' | 'none';

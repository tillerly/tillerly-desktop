import type { DesktopMachine, DesktopStart, DesktopUpdate } from '../../bridge/bridge.types';
import type {
  ConfirmationView,
  DesktopNotification,
  MenuItemSpec,
  Question,
} from '../runner-app.interface';
import type {
  AppAction,
  AppWindow,
  IpcAnswer,
  SecondInstance,
  TrayIcon,
} from '../runner-app.types';

// The desktop Tillerly Desktop lives on (D157, D180): Electron's tray, menu, two windows, dialogs,
// shell, clipboard and scheme behind one port, so that what the app decides is tested without Electron.
export abstract class Desktop {
  // The tray's icon, its menu and its tooltip, made the first time and changed after.
  abstract show(icon: TrayIcon, items: readonly MenuItemSpec[], tooltip: string): void;

  // What a click of the menu asks.
  abstract onAction(listener: (action: AppAction) => void): void;

  // The application started again while it runs: what that start was given — a control plane
  // (--url), a link —, if anything.
  abstract onSecondInstance(listener: (told: SecondInstance) => void): void;

  // A link of the application's own scheme, opened from outside while it runs (macOS says it so).
  abstract onOutsideLink(listener: (link: string) => void): void;

  // The application's icon in the Dock clicked.
  abstract onActivate(listener: () => void): void;

  // The window of a Machine confirmation (D160), opened or brought forward; closed once no job waits.
  abstract openConfirmation(title: string): void;
  abstract closeConfirmation(): void;

  // The dashboard's window (D180), the main one: opened or brought forward, on a path of the
  // dashboard when one is given, else as it is. Closing it hides it.
  abstract openDashboard(path: string | null): void;

  // The path of the page the dashboard's window shows, none while it is not open.
  abstract shownPath(): string | null;

  // Every request of the dashboard's window, answered by the application's scheme.
  abstract serveDashboard(handler: (request: Request) => Promise<Response>): void;

  // What a Machine confirmation's window shows, when it is open.
  abstract sendConfirmation(view: ConfirmationView): void;

  // The person's machine, to the dashboard's window when it is open: Settings › This machine.
  abstract sendMachine(machine: DesktopMachine): void;

  // Tillerly Desktop's update, to the dashboard's window when it is open: its banner.
  abstract sendUpdate(update: DesktopUpdate): void;

  // This machine's API's start, to the dashboard's window when it is open: its start gate.
  abstract sendStart(start: DesktopStart): void;

  // The dashboard's window, when it is open, loaded again on a path — once the main process signed the
  // person in by itself —, never brought forward. Nothing when it is closed.
  abstract reloadDashboard(path: string): void;

  // A file or folder shown in the system's file manager (Show the copy).
  abstract showItem(path: string): void;

  // What a window may ask on a channel — only that window: its payload is the renderer's, untrusted,
  // read with a schema by the handler before anything is done with it.
  abstract handle(
    channel: string,
    window: AppWindow,
    handler: (payload: unknown) => IpcAnswer | Promise<IpcAnswer>,
  ): void;

  // A question asked before an action: true when it is confirmed.
  abstract ask(question: Question): Promise<boolean>;

  // A page outside the application, in the person's browser: http and https only.
  abstract openExternal(url: string): Promise<void>;

  // A file in the application the system opens it with: the service's logs. What the system said when it
  // could not open it; nothing (an empty text) once it opened.
  abstract openPath(path: string): Promise<string>;

  // A notification of the system; a click on it opens its page in the dashboard's window (D180).
  abstract notify(notification: DesktopNotification): void;

  // Installed on macOS: whether the system opens the application at the person's login, by
  // Electron's own login item.
  abstract openAtLogin(open: boolean): void;

  // Installed on Linux: the application made the system's handler of tillerly:// links,
  // through its desktop entry.
  abstract handleLinks(): void;

  // Gives up being the one instance of the app (main.ts), for the one started next: an update.
  abstract handOver(): void;

  abstract quit(): void;
}

import type { DesktopStart, DesktopUpdate } from '../../src/protocol/desktop/desktop.types';
import type { ApiServiceReport } from '../../src/service/api/api-service.types';
import { API_COMMAND } from '../../src/service/service.constants';
import type { ConfirmationAnswer } from '../../src/confirmations/confirmations.types';
import { BehaviorSubject, Subject } from 'rxjs';
import type {
  Notification,
  NotificationMutes,
} from '../../src/protocol/notifications/notifications.types';
import { NotificationMutesStore } from '../../src/runner-app/notifications/notification-mutes.port';
import { NotificationsStream } from '../../src/runner-app/notifications/notifications-stream.port';
import type { RunnerStatus } from '../../src/control/control.types';
import { RunnerSocket } from '../../src/runner-app/control-socket/runner-socket.port';
import { Desktop } from '../../src/runner-app/desktop/desktop.port';
import { LoginItems } from '../../src/runner-app/login/login-items.port';
import { AppUpdater } from '../../src/runner-app/updater/app-updater.port';
import { RunnerCli } from '../../src/runner-app/runner-cli/runner-cli.port';
import type {
  AppView,
  CommandResult,
  LoginProgram,
  DesktopNotification,
  MenuItemSpec,
  PairingRun,
  Question,
} from '../../src/runner-app/runner-app.interface';
import type {
  AppAction,
  AppWindow,
  IpcAnswer,
  SecondInstance,
  TrayIcon,
  UpdaterEvent,
} from '../../src/runner-app/runner-app.types';
import { AppNetwork } from '../../src/runner-app/dashboard/app-network.port';
import { Keychain } from '../../src/runner-app/sign-in/keychain.port';
import type { KeychainBackend } from '../../src/runner-app/sign-in/sign-in.types';
import type { ServiceReport } from '../../src/service/service.types';
import { reportOf } from './app-fixtures';

// The Runner app's ports kept in memory for its tests: the Runner's control socket and command,
// the desktop, the updater, the login items, the stream of notifications, the mutes, the network
// and the keychain — each told by the test, and each recording what the app asked of it.
//
// The Runner's control socket, as the test moves it.
export class SocketInMemory extends RunnerSocket {
  readonly status = new BehaviorSubject<RunnerStatus | null>(null);
  // What the app wrote on the socket (D160), and whether the Runner takes it.
  readonly answers: ConfirmationAnswer[] = [];
  readonly forgotten: string[] = [];
  takes = true;

  answer(answer: ConfirmationAnswer): Promise<boolean> {
    this.answers.push(answer);
    return Promise.resolve(this.takes);
  }

  forget(id: string): Promise<boolean> {
    this.forgotten.push(id);
    return Promise.resolve(this.takes);
  }
}

// A command of the Runner as the app ran it: its arguments, and the variables it was given.
export interface RanCommand {
  args: string[];
  given: Record<string, string>;
}

// The Runner's command as the test sees it: what the app ran, its service as status --json says it,
// and the answers the test chose.
export class CliInMemory extends RunnerCli {
  readonly ran: RanCommand[] = [];
  report: ServiceReport = reportOf(true, true, true);
  // A command refused: its first argument after service, and what it said.
  refused = new Map<string, string>();
  pairing: { run: PairingRun; end: (result: CommandResult) => void; stopped: boolean } | null =
    null;

  run(args: readonly string[], given: Readonly<Record<string, string>>): Promise<CommandResult> {
    this.ran.push({ args: Array.from(args), given: Object.fromEntries(Object.entries(given)) });
    const said = this.refused.get(args[1] ?? '');
    return Promise.resolve({ ok: said === undefined, said: said ?? 'Done.' });
  }

  // The API's service as api status --json says it: null prints nothing a schema reads.
  apiReport: ApiServiceReport | null = null;

  // status --json, as the Runner prints it: the API's for api status --json, else the Runner's.
  printed(args: readonly string[] = []): Promise<string> {
    const printed: unknown = args[0] === API_COMMAND ? this.apiReport : this.report;
    return Promise.resolve(`${JSON.stringify(printed)}\n`);
  }

  pair(): PairingRun {
    let end: (result: CommandResult) => void = () => undefined;
    const ended = new Promise<CommandResult>((resolve) => {
      end = resolve;
    });
    const pairing = {
      run: {
        ended,
        stop: () => {
          pairing.stopped = true;
          end({ ok: true, said: '' });
          return Promise.resolve();
        },
      },
      end,
      stopped: false,
    };
    this.pairing = pairing;
    return pairing.run;
  }
}

// The desktop, with the answer the test chose to each question.
export class DesktopInMemory extends Desktop {
  readonly asked: Question[] = [];
  readonly opened: string[] = [];
  answer = true;
  quitted = false;
  handedOver = false;
  openedAtLogin: boolean | null = null;
  linksHandled = false;
  readonly updatesSent: DesktopUpdate[] = [];

  show(_icon: TrayIcon, _items: readonly MenuItemSpec[]): void {}
  onAction(_listener: (action: AppAction) => void): void {}
  // What a later start, a link from outside and the Dock's icon tell, as the test tells them.
  secondInstance: (told: SecondInstance) => void = () => undefined;
  outsideLink: (link: string) => void = () => undefined;
  activated: () => void = () => undefined;
  onSecondInstance(listener: (told: SecondInstance) => void): void {
    this.secondInstance = listener;
  }
  onOutsideLink(listener: (link: string) => void): void {
    this.outsideLink = listener;
  }
  onActivate(listener: () => void): void {
    this.activated = listener;
  }
  // The titles of This machine's windows opened, or brought forward.
  readonly windows: string[] = [];
  openWindow(title: string): void {
    this.windows.push(title);
  }
  // The pages the dashboard's window was opened on (null: as it was).
  readonly dashboards: (string | null)[] = [];
  openDashboard(path: string | null): void {
    this.dashboards.push(path);
  }
  // The handler of the application's scheme, once served.
  served: ((request: Request) => Promise<Response>) | null = null;
  serveDashboard(handler: (request: Request) => Promise<Response>): void {
    this.served = handler;
  }
  // The handlers of the windows' calls, by channel, with the window each answers.
  readonly handlers = new Map<
    string,
    { window: AppWindow; handler: (payload: unknown) => IpcAnswer | Promise<IpcAnswer> }
  >();
  send(_view: AppView): void {}
  handle(
    channel: string,
    window: AppWindow,
    handler: (payload: unknown) => IpcAnswer | Promise<IpcAnswer>,
  ): void {
    this.handlers.set(channel, { window, handler });
  }
  copy(): void {}

  readonly notified: DesktopNotification[] = [];

  notify(notification: DesktopNotification): void {
    this.notified.push(notification);
  }

  ask(question: Question): Promise<boolean> {
    this.asked.push(question);
    return Promise.resolve(this.answer);
  }

  openExternal(url: string): Promise<void> {
    this.opened.push(url);
    return Promise.resolve();
  }

  openPath(): Promise<void> {
    return Promise.resolve();
  }

  openAtLogin(open: boolean): void {
    this.openedAtLogin = open;
  }

  handleLinks(): void {
    this.linksHandled = true;
  }

  sendUpdate(update: DesktopUpdate): void {
    this.updatesSent.push(update);
  }

  // This machine's API's starts sent to the dashboard's window, the paths it was loaded on again, and
  // the items shown in the file manager.
  readonly startsSent: DesktopStart[] = [];
  readonly reloads: string[] = [];
  readonly itemsShown: string[] = [];

  sendStart(start: DesktopStart): void {
    this.startsSent.push(start);
  }

  reloadDashboard(path: string): void {
    this.reloads.push(path);
  }

  showItem(path: string): void {
    this.itemsShown.push(path);
  }

  handOver(): void {
    this.handedOver = true;
  }

  quit(): void {
    this.quitted = true;
  }
}

// Tillerly Desktop's updater, told by the test: what it says, what it was asked.
export class UpdaterInMemory extends AppUpdater {
  readonly told = new Subject<UpdaterEvent>();
  readonly events = this.told.asObservable();
  checks = 0;
  downloads = 0;
  installed = false;
  // What download does: the events the test chose, or a refusal.
  downloadOutcome: UpdaterEvent[] | 'refused' = [];
  // What check does: nothing, or the error the test chose.
  checkRefusal: Error | null = null;

  check(): Promise<void> {
    this.checks += 1;
    return this.checkRefusal === null ? Promise.resolve() : Promise.reject(this.checkRefusal);
  }

  download(): Promise<void> {
    this.downloads += 1;
    const outcome = this.downloadOutcome;
    if (outcome === 'refused') {
      return Promise.reject(new Error('the feed refused the download'));
    }
    outcome.forEach((event) => this.told.next(event));
    return Promise.resolve();
  }

  install(): void {
    this.installed = true;
  }
}

export class LoginItemsInMemory extends LoginItems {
  readonly platform = process.platform;
  readonly written: LoginProgram[] = [];

  constructor(readonly packaged = false) {
    super();
  }

  write(program: LoginProgram): Promise<void> {
    this.written.push(program);
    return Promise.resolve();
  }

  remove(): Promise<string[]> {
    return Promise.resolve([]);
  }
}

// The control plane's stream of notifications, told by the test: what it tells, and when it opened.
export class StreamInMemory extends NotificationsStream {
  readonly told = new Subject<Notification>();
  readonly notifications = this.told.asObservable();
  readonly opens = new Subject<void>();
  readonly opened = this.opens.asObservable();
}

// The member's mutes as their control plane keeps them (D161): what it holds, how many reads it
// answered, and the failure it answers with instead, while one is set.
export class MutesStoreInMemory extends NotificationMutesStore {
  kept: NotificationMutes = { muted: ['session_failed'] };
  reads = 0;
  failure: Error | null = null;

  read(): Promise<NotificationMutes> {
    this.reads += 1;
    return this.answer(() => this.kept);
  }

  save(mutes: NotificationMutes): Promise<NotificationMutes> {
    return this.answer(() => {
      this.kept = { muted: Array.from(mutes.muted) };
      return this.kept;
    });
  }

  private answer(answered: () => NotificationMutes): Promise<NotificationMutes> {
    return this.failure === null ? Promise.resolve(answered()) : Promise.reject(this.failure);
  }
}

// The machine's keychain, as the test chooses it: one that keeps the key (its ciphertext the text
// reversed and marked, so that a file never holds the token in clear), or none (basic_text).
export class KeychainInMemory extends Keychain {
  constructor(private readonly kept: KeychainBackend = 'system') {
    super();
  }

  backend(): Promise<KeychainBackend> {
    return Promise.resolve(this.kept);
  }

  encrypt(text: string): Promise<Buffer> {
    return Promise.resolve(Buffer.from(`sealed:${Array.from(text).reverse().join('')}`));
  }

  decrypt(ciphertext: Buffer): Promise<string> {
    const text = ciphertext.toString();
    return text.startsWith('sealed:')
      ? Promise.resolve(Array.from(text.slice('sealed:'.length)).reverse().join(''))
      : Promise.reject(new Error('Not a ciphertext of this keychain'));
  }
}

// The main process's network, as the test answers it: each request kept, read whole, and answered by
// the next answer the test gave — a request beyond them fails the test, naming what was asked.
export interface SentRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

export class NetworkInMemory extends AppNetwork {
  readonly sent: SentRequest[] = [];
  private readonly answers: (() => Response)[] = [];

  answering(answer: () => Response): this {
    this.answers.push(answer);
    return this;
  }

  async send(request: Request): Promise<Response> {
    this.sent.push({
      method: request.method,
      url: request.url,
      headers: Object.fromEntries(request.headers.entries()),
      body: await request.text(),
    });
    const answer = this.answers.shift();
    if (answer === undefined) {
      throw new Error(`No answer for ${request.method} ${request.url}`);
    }
    return answer();
  }
}

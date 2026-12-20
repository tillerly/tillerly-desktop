import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import {
  app,
  autoUpdater,
  BrowserWindow,
  dialog,
  type IpcMainInvokeEvent,
  ipcMain,
  Menu,
  type MenuItemConstructorOptions,
  type MessageBoxOptions,
  nativeImage,
  type NativeImage,
  Notification,
  protocol,
  session,
  shell,
  Tray,
  type WebContents,
} from 'electron';
import { join } from 'node:path';
import {
  DASHBOARD_ORIGIN,
  DASHBOARD_PERMISSIONS,
  DASHBOARD_SCHEME,
  EXTERNAL_LINK,
} from '../dashboard/dashboard.constants';
import type { DesktopMachine, DesktopStart, DesktopUpdate } from '../../bridge/bridge.types';
import { APP_CHANNELS, DESKTOP_CHANNELS } from '../ipc.constants';
import {
  APP_BUNDLE,
  DASHBOARD_WINDOW_SIZE,
  OUTSIDE_LINK_SCHEME,
  WINDOW_SIZE,
} from '../runner-app.constants';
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
import { secondInstanceSchema } from '../runner-app.validators';
import { Desktop } from './desktop.port';

// Electron, Tillerly Desktop's desktop (D157, D180): the application in the Dock and its tray, its
// menu built from the menu's items, and two windows hardened alike — context isolation, a sandbox, no
// Node, a preload of a few calls answered only to its own window's main frame. A Machine confirmation's
// window is a file that navigates nowhere; the dashboard's window is the application's
// scheme, navigates within its origin only, hands an http(s) link to the browser, is granted the
// clipboard's write alone, and hides when it is closed.
@Injectable()
export class ElectronDesktop extends Desktop implements OnApplicationShutdown {
  private tray: Tray | null = null;
  private confirmation: BrowserWindow | null = null;
  private dashboard: BrowserWindow | null = null;
  // Set once the application quits: the dashboard's window then closes rather than hides.
  private quitting = false;
  private listener: (action: AppAction) => void = () => undefined;
  private readonly assets = join(__dirname, APP_BUNDLE.assets);
  private readonly notifications = new Set<Notification>();

  private readonly templates: Readonly<
    Record<MenuItemSpec['kind'], (item: MenuItemSpec) => MenuItemConstructorOptions>
  > = {
    text: (item) => ({ label: item.label, enabled: false }),
    action: (item) => ({
      label: item.label,
      enabled: item.enabled,
      click: () => this.clicked(item.action),
    }),
    separator: () => ({ type: 'separator' }),
    submenu: (item) => ({
      label: item.label,
      enabled: item.enabled,
      submenu: item.items.map((child) => this.templateOf(child)),
    }),
  };

  // The web contents of each window, while it is open.
  private readonly contents: Readonly<Record<AppWindow, () => WebContents | null>> = {
    dashboard: () => this.openContents(this.dashboard),
    confirmation: () => this.openContents(this.confirmation),
  };

  constructor() {
    super();
    // In the Dock: its icon opens the dashboard's window.
    void app.dock?.show();
    // The application stays when its windows close: the tray, the notifications, the pairing go on.
    app.on('window-all-closed', () => undefined);
    app.on('before-quit', () => {
      this.quitting = true;
    });
    // Restart to update closes the windows before `before-quit` is emitted: a dashboard that hid then
    // would keep the application running, and its update never installed.
    autoUpdater.on('before-quit-for-update', () => {
      this.quitting = true;
    });
    // The windows' fields copy and paste on macOS through the Edit menu's roles.
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]),
    );
    // What a page may ask beyond the web's defaults: the dashboard's clipboard, and nothing else.
    session.defaultSession.setPermissionRequestHandler((contents, permission, grant) =>
      grant(this.grants(contents, permission)),
    );
    session.defaultSession.setPermissionCheckHandler((contents, permission) =>
      this.grants(contents, permission),
    );
  }

  show(icon: TrayIcon, items: readonly MenuItemSpec[], tooltip: string): void {
    const image = this.imageOf(icon);
    const tray = this.tray ?? new Tray(image);
    this.tray = tray;
    tray.setImage(image);
    tray.setToolTip(tooltip);
    tray.setContextMenu(Menu.buildFromTemplate(items.map((item) => this.templateOf(item))));
  }

  onAction(listener: (action: AppAction) => void): void {
    this.listener = listener;
  }

  onSecondInstance(listener: (told: SecondInstance) => void): void {
    app.on('second-instance', (_event, _argv, _directory, told: unknown) =>
      listener(secondInstanceSchema.parse(told)),
    );
  }

  onOutsideLink(listener: (link: string) => void): void {
    app.on('open-url', (event, link) => {
      event.preventDefault();
      listener(link);
    });
  }

  onActivate(listener: () => void): void {
    app.on('activate', () => listener());
  }

  // Open and in front already, asked again — the tray's item, the page's button, pressed once more —, it is
  // left as it is: no focus taken again and again (D220).
  openConfirmation(title: string): void {
    const open = this.confirmation;
    if (open && !open.isDestroyed()) {
      this.bringForwardUnlessInFront(open);
      return;
    }
    const window = new BrowserWindow({
      width: WINDOW_SIZE.width,
      height: WINDOW_SIZE.height,
      minWidth: WINDOW_SIZE.minWidth,
      minHeight: WINDOW_SIZE.minHeight,
      title,
      show: false,
      autoHideMenuBar: true,
      webPreferences: this.preferencesWith(APP_BUNDLE.preload),
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', (event) => event.preventDefault());
    window.once('ready-to-show', () => this.bringForward(window));
    window.on('closed', () => {
      this.confirmation = null;
    });
    this.confirmation = window;
    void window.loadFile(join(__dirname, APP_BUNDLE.window));
  }

  closeConfirmation(): void {
    this.confirmation?.close();
  }

  openDashboard(path: string | null): void {
    const open = this.dashboard;
    if (open && !open.isDestroyed()) {
      if (path !== null) {
        void open.loadURL(`${DASHBOARD_ORIGIN}${path}`);
      }
      this.bringForward(open);
      return;
    }
    const window = new BrowserWindow({
      width: DASHBOARD_WINDOW_SIZE.width,
      height: DASHBOARD_WINDOW_SIZE.height,
      minWidth: DASHBOARD_WINDOW_SIZE.minWidth,
      minHeight: DASHBOARD_WINDOW_SIZE.minHeight,
      show: false,
      autoHideMenuBar: true,
      webPreferences: this.preferencesWith(APP_BUNDLE.dashboardPreload),
    });
    const contents = window.webContents;
    // A new window asked by the page (window.open, a link of target _blank): never one of the
    // application's; an http(s) page goes to the browser.
    contents.setWindowOpenHandler(({ url }) => {
      void this.openExternal(url);
      return { action: 'deny' };
    });
    // Within the dashboard's origin only; a page elsewhere goes to the browser.
    const staysIn = (event: Electron.Event, url: string): void => {
      if (!url.startsWith(`${DASHBOARD_ORIGIN}/`)) {
        event.preventDefault();
        void this.openExternal(url);
      }
    };
    contents.on('will-navigate', staysIn);
    contents.on('will-redirect', staysIn);
    contents.on('will-attach-webview', (event) => event.preventDefault());
    window.once('ready-to-show', () => this.bringForward(window));
    // Closing it hides it: the tray stays, the sessions go on (D157). Quitting closes it.
    window.on('close', (event) => {
      if (!this.quitting) {
        event.preventDefault();
        window.hide();
      }
    });
    window.on('closed', () => {
      this.dashboard = null;
    });
    this.dashboard = window;
    void window.loadURL(`${DASHBOARD_ORIGIN}${path ?? '/'}`);
  }

  shownPath(): string | null {
    const shown = this.contents.dashboard()?.getURL() ?? '';
    if (!URL.canParse(shown)) {
      return null;
    }
    return new URL(shown).pathname;
  }

  serveDashboard(handler: (request: Request) => Promise<Response>): void {
    protocol.handle(DASHBOARD_SCHEME, handler);
  }

  sendConfirmation(view: ConfirmationView): void {
    this.contents.confirmation()?.send(APP_CHANNELS.view, view);
  }

  sendMachine(machine: DesktopMachine): void {
    this.contents.dashboard()?.send(DESKTOP_CHANNELS.machine, machine);
  }

  sendUpdate(update: DesktopUpdate): void {
    this.contents.dashboard()?.send(DESKTOP_CHANNELS.update, update);
  }

  sendStart(start: DesktopStart): void {
    this.contents.dashboard()?.send(DESKTOP_CHANNELS.start, start);
  }

  reloadDashboard(path: string): void {
    void this.contents.dashboard()?.loadURL(`${DASHBOARD_ORIGIN}${path}`);
  }

  showItem(path: string): void {
    shell.showItemInFolder(path);
  }

  handle(
    channel: string,
    window: AppWindow,
    handler: (payload: unknown) => IpcAnswer | Promise<IpcAnswer>,
  ): void {
    ipcMain.handle(channel, (event, payload: unknown) => {
      if (!this.isFrom(event, window)) {
        throw new Error(`Only the ${window} window may ask`);
      }
      return handler(payload);
    });
  }

  async ask(question: Question): Promise<boolean> {
    const options: MessageBoxOptions = {
      type: 'warning',
      message: question.title,
      detail: question.detail,
      buttons: [question.cancel, question.confirm],
      // Enter cancels: what is asked stops sessions.
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    };
    const window = BrowserWindow.getFocusedWindow();
    const answer =
      window && !window.isDestroyed()
        ? await dialog.showMessageBox(window, options)
        : await dialog.showMessageBox(options);
    return answer.response === 1;
  }

  async openExternal(url: string): Promise<void> {
    if (EXTERNAL_LINK.test(url)) {
      await shell.openExternal(url);
    }
  }

  openPath(path: string): Promise<string> {
    return shell.openPath(path);
  }

  // Electron's Notification, where the system has notifications (a Linux without a notification
  // daemon has none: it shows nothing); a click opens its page in the dashboard's window (D180). Held
  // until it is clicked or closed: one nothing holds is collected, and its click lost.
  notify({ title, body, path }: DesktopNotification): void {
    if (!Notification.isSupported()) {
      return;
    }
    const shown = new Notification({ title, body });
    this.notifications.add(shown);
    shown.on('click', () => {
      this.notifications.delete(shown);
      this.openDashboard(path);
    });
    shown.on('close', () => this.notifications.delete(shown));
    shown.show();
  }

  openAtLogin(open: boolean): void {
    app.setLoginItemSettings({ openAtLogin: open });
  }

  handleLinks(): void {
    app.setAsDefaultProtocolClient(OUTSIDE_LINK_SCHEME);
  }

  handOver(): void {
    app.releaseSingleInstanceLock();
  }

  quit(): void {
    app.quit();
  }

  onApplicationShutdown(): void {
    this.tray?.destroy();
  }

  private preferencesWith(preload: string): Electron.WebPreferences {
    return {
      preload: join(__dirname, preload),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false,
    };
  }

  // A confirmation's window already open, brought in front unless it is: told so, its answers off a
  // moment again (use-armed.ts) — the main process says it, the window does not wait for the system's
  // focus, which a window raised while the application is not active never receives.
  private bringForwardUnlessInFront(window: BrowserWindow): void {
    if (window.isVisible() && window.isFocused()) {
      return;
    }
    window.webContents.send(APP_CHANNELS.shown);
    this.bringForward(window);
  }

  private bringForward(window: BrowserWindow): void {
    window.show();
    window.focus();
    app.focus({ steal: true });
  }

  private openContents(window: BrowserWindow | null): WebContents | null {
    return window && !window.isDestroyed() ? window.webContents : null;
  }

  // A call is its window's, from its main frame: never another window's, nor a frame inside a page.
  private isFrom(event: IpcMainInvokeEvent, window: AppWindow): boolean {
    const contents = this.contents[window]();
    return (
      contents !== null &&
      event.sender === contents &&
      event.senderFrame !== null &&
      event.senderFrame === contents.mainFrame
    );
  }

  private grants(contents: WebContents | null, permission: string): boolean {
    return (
      contents !== null &&
      contents === this.contents.dashboard() &&
      DASHBOARD_PERMISSIONS.has(permission)
    );
  }

  private templateOf(item: MenuItemSpec): MenuItemConstructorOptions {
    return this.templates[item.kind](item);
  }

  private clicked(action: AppAction | null): void {
    if (action) {
      this.listener(action);
    }
  }

  // The helm with its state's mark: a template image on macOS, which the menu bar tints; a light
  // one on Linux, whose panels are dark.
  private imageOf(icon: TrayIcon): NativeImage {
    const file =
      process.platform === 'darwin' ? `tray-${icon}Template.png` : `tray-${icon}-light.png`;
    return nativeImage.createFromPath(join(this.assets, file));
  }
}

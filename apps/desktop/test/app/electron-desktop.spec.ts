import type { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ElectronDesktop } from '../../src/app/desktop/electron-desktop.adapter';

// The dashboard's window on Electron: closed by its person, it hides and the application goes on;
// closed because the application quits — or restarts to update, where Electron closes the windows
// before it says that it quits —, it closes. And a Machine confirmation's window asked again while it is
// in front takes the focus no more.

interface FakeWindowState {
  emit: (event: string, payload?: object) => boolean;
  hidden: boolean;
  visible: boolean;
  focused: boolean;
  focusedTimes: number;
  webContents: { sent: string[] };
}

const electron = vi.hoisted(() => ({
  windows: [] as FakeWindowState[],
  app: null as EventEmitter | null,
  autoUpdater: null as EventEmitter | null,
}));

vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events');
  class FakeContents extends Emitter {
    // The channels the main process sent the window, in order.
    readonly sent: string[] = [];
    setWindowOpenHandler(): void {
      return undefined;
    }
    send(channel: string): void {
      this.sent.push(channel);
    }
  }
  class FakeWindow extends Emitter {
    hidden = false;
    visible = false;
    focused = false;
    focusedTimes = 0;
    readonly webContents = new FakeContents();

    constructor() {
      super();
      electron.windows.push(this);
    }

    hide(): void {
      this.hidden = true;
    }

    isDestroyed(): boolean {
      return false;
    }

    loadURL(): Promise<void> {
      return Promise.resolve();
    }

    loadFile(): Promise<void> {
      return Promise.resolve();
    }

    show(): void {
      this.visible = true;
    }

    focus(): void {
      this.focused = true;
      this.focusedTimes += 1;
    }

    isVisible(): boolean {
      return this.visible;
    }

    isFocused(): boolean {
      return this.focused;
    }
  }
  // The application, which a window brought forward takes the focus for.
  class FakeApp extends Emitter {
    focus(): void {
      return undefined;
    }
  }
  electron.app = new FakeApp();
  electron.autoUpdater = new Emitter();
  return {
    app: electron.app,
    autoUpdater: electron.autoUpdater,
    BrowserWindow: FakeWindow,
    Menu: { setApplicationMenu: () => undefined, buildFromTemplate: () => ({}) },
    session: {
      defaultSession: {
        setPermissionRequestHandler: () => undefined,
        setPermissionCheckHandler: () => undefined,
      },
    },
  };
});

// The dashboard's window asked to close: whether it was kept, and whether it hid.
const closeAsked = () => {
  const window = electron.windows.at(-1);
  const preventDefault = vi.fn();
  window?.emit('close', { preventDefault });
  return { kept: preventDefault.mock.calls.length > 0, hidden: window?.hidden };
};

beforeEach(() => {
  electron.app?.removeAllListeners();
  electron.autoUpdater?.removeAllListeners();
  new ElectronDesktop().openDashboard(null);
});

describe('the dashboard’s window asked to close', () => {
  test('Given the application running, when its person closes it, then it hides and stays', () => {
    expect(closeAsked()).toEqual({ kept: true, hidden: true });
  });

  test('Given Restart to update, when Electron closes the windows before it says the application quits, then it closes', () => {
    electron.autoUpdater?.emit('before-quit-for-update');

    expect(closeAsked()).toEqual({ kept: false, hidden: false });
  });

  test('Given the application quitting, when its windows close, then it closes', () => {
    electron.app?.emit('before-quit');

    expect(closeAsked()).toEqual({ kept: false, hidden: false });
  });
});

describe('the window of a Machine confirmation asked again (D220)', () => {
  test('Given its window open and in front, when it is asked again and again, then it takes the focus no more; behind another window, it is brought forward and told so, its answers off a moment again', () => {
    const desktop = new ElectronDesktop();
    desktop.openConfirmation('Confirm on this machine');
    const window = electron.windows.at(-1);
    window?.emit('ready-to-show');
    expect(window?.focusedTimes).toBe(1);

    desktop.openConfirmation('Confirm on this machine');
    desktop.openConfirmation('Confirm on this machine');
    expect(window?.focusedTimes).toBe(1);
    expect(window?.webContents.sent).toEqual([]);

    // The person went to another window.
    electron.windows.forEach((shown) => {
      shown.focused = false;
    });
    desktop.openConfirmation('Confirm on this machine');
    expect(window?.focusedTimes).toBe(2);
    expect(window?.webContents.sent).toEqual(['runner-app:shown']);
    expect(electron.windows.at(-1)).toBe(window);
  });
});

import type { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ElectronDesktop } from '../../src/app/desktop/electron-desktop.adapter';

// The dashboard's window on Electron: closed by its person, it hides and the application goes on;
// closed because the application quits — or restarts to update, where Electron closes the windows
// before it says that it quits —, it closes.

const electron = vi.hoisted(() => ({
  windows: [] as { emit: (event: string, payload: object) => boolean; hidden: boolean }[],
  app: null as EventEmitter | null,
  autoUpdater: null as EventEmitter | null,
}));

vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events');
  class FakeContents extends Emitter {
    setWindowOpenHandler(): void {
      return undefined;
    }
  }
  class FakeWindow extends Emitter {
    hidden = false;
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
  }
  electron.app = new Emitter();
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

// The preload of the dashboard's window (D180): the bridge `window.tillerlyDesktop`, with no Node.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { DesktopStart, DesktopUpdate } from '../protocol/desktop/bridge/bridge.types';
import { DESKTOP_BRIDGE, DESKTOP_CHANNELS } from './ipc.constants';
import type { TillerlyDesktopBridge } from './runner-app.interface';

// The dashboard's preload (D180): the bridge, window.tillerlyDesktop, in a sandbox with no Node —
// This machine opened, Tillerly Desktop's update followed, downloaded and installed, and this
// machine's API's start followed, tried again, its copy shown. The main process answers it to the
// dashboard's window alone (AppIpcService). Everything else the dashboard does goes through /api on
// its own origin, or the web's own interfaces.
const bridge: TillerlyDesktopBridge = {
  openThisMachine: () => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.openThisMachine);
  },
  // Told the state now, then at each change the main process pushes, until the call returned.
  onUpdate: (listener) => {
    const pushed = (_event: IpcRendererEvent, update: DesktopUpdate): void => listener(update);
    ipcRenderer.on(DESKTOP_CHANNELS.update, pushed);
    void ipcRenderer
      .invoke(DESKTOP_CHANNELS.update)
      .then((update: DesktopUpdate) => listener(update));
    return () => {
      ipcRenderer.removeListener(DESKTOP_CHANNELS.update, pushed);
    };
  },
  downloadUpdate: () => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.downloadUpdate);
  },
  restartToUpdate: () => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.restartToUpdate);
  },
  // Told the start now, then at each change, until the call returned.
  onStart: (listener) => {
    const pushed = (_event: IpcRendererEvent, start: DesktopStart): void => listener(start);
    ipcRenderer.on(DESKTOP_CHANNELS.start, pushed);
    void ipcRenderer.invoke(DESKTOP_CHANNELS.start).then((start: DesktopStart) => listener(start));
    return () => {
      ipcRenderer.removeListener(DESKTOP_CHANNELS.start, pushed);
    };
  },
  tryAgain: () => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.tryAgain);
  },
  showCopy: () => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.showCopy);
  },
};

contextBridge.exposeInMainWorld(DESKTOP_BRIDGE, bridge);

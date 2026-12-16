// The preload of the dashboard's window (D180): the bridge `window.tillerlyDesktop`, with no Node.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { DesktopMachine, DesktopStart, DesktopUpdate } from '../bridge/bridge.types';
import { DESKTOP_BRIDGE, DESKTOP_CHANNELS } from './ipc.constants';
import type { TillerlyDesktopBridge } from './runner-app.interface';

// The dashboard's preload (D180): the bridge, window.tillerlyDesktop, in a sandbox with no Node —
// the person's machine followed, acted on and changed (D206), Tillerly Desktop's update followed, downloaded and installed, and this
// machine's API's start followed, tried again, its copy shown. The main process answers it to the
// dashboard's window alone (AppIpcService). Everything else the dashboard does goes through /api on
// its own origin, or the web's own interfaces.
const bridge: TillerlyDesktopBridge = {
  // Told the machine now, then at each change, until the call returned.
  onMachine: (listener) => {
    const pushed = (_event: IpcRendererEvent, machine: DesktopMachine): void => listener(machine);
    ipcRenderer.on(DESKTOP_CHANNELS.machine, pushed);
    void ipcRenderer
      .invoke(DESKTOP_CHANNELS.machine)
      .then((machine: DesktopMachine) => listener(machine));
    return () => {
      ipcRenderer.removeListener(DESKTOP_CHANNELS.machine, pushed);
    };
  },
  actOnMachine: (action) => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.actOnMachine, action);
  },
  changeMachine: (change) => ipcRenderer.invoke(DESKTOP_CHANNELS.changeMachine, change),
  muteNotification: (change) => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.muteNotification, change);
  },
  forgetConfirmation: (id) => {
    void ipcRenderer.invoke(DESKTOP_CHANNELS.forgetConfirmation, id);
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

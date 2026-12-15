// The preload of This machine's window: its bridge to the main process, `window.runnerApp`.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { APP_BRIDGE, APP_CHANNELS } from './ipc.constants';
import type { AppView, RunnerAppBridge } from './runner-app.interface';

// The Runner app's preload: the few calls its window may make, in a sandbox, with no Node —
// window.runnerApp. The main process reads each payload with its schema (AppIpcService).
const bridge: RunnerAppBridge = {
  view: () => ipcRenderer.invoke(APP_CHANNELS.view),
  onView: (listener) => {
    const handler = (_event: IpcRendererEvent, view: AppView) => listener(view);
    ipcRenderer.on(APP_CHANNELS.view, handler);
    return () => {
      ipcRenderer.removeListener(APP_CHANNELS.view, handler);
    };
  },
  act: (action) => ipcRenderer.invoke(APP_CHANNELS.act, action),
  pair: () => ipcRenderer.invoke(APP_CHANNELS.pair),
  approveAgain: () => ipcRenderer.invoke(APP_CHANNELS.approveAgain),
  saveEnvironment: (change) => ipcRenderer.invoke(APP_CHANNELS.environment, change),
  copy: (text) => ipcRenderer.invoke(APP_CHANNELS.copy, text),
  mute: (change) => ipcRenderer.invoke(APP_CHANNELS.notifications, change),
  answerConfirmation: (answer) => ipcRenderer.invoke(APP_CHANNELS.confirmation, answer),
  forgetConfirmation: (id) => ipcRenderer.invoke(APP_CHANNELS.forgetConfirmation, id),
};

contextBridge.exposeInMainWorld(APP_BRIDGE, bridge);

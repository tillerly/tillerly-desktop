// The preload of a Machine confirmation's window: its bridge to the main process, `window.runnerApp`.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { APP_BRIDGE, APP_CHANNELS } from './ipc.constants';
import type { ConfirmationView, RunnerAppBridge } from './runner-app.interface';

// The few calls that window may make, in a sandbox, with no Node — window.runnerApp. The main process
// reads each payload with its schema (AppIpcService).
const bridge: RunnerAppBridge = {
  view: () => ipcRenderer.invoke(APP_CHANNELS.view),
  onView: (listener) => {
    const handler = (_event: IpcRendererEvent, view: ConfirmationView) => listener(view);
    ipcRenderer.on(APP_CHANNELS.view, handler);
    return () => {
      ipcRenderer.removeListener(APP_CHANNELS.view, handler);
    };
  },
  onShown: (listener) => {
    const handler = () => listener();
    ipcRenderer.on(APP_CHANNELS.shown, handler);
    return () => {
      ipcRenderer.removeListener(APP_CHANNELS.shown, handler);
    };
  },
  answerConfirmation: (answer) => ipcRenderer.invoke(APP_CHANNELS.confirmation, answer),
};

contextBridge.exposeInMainWorld(APP_BRIDGE, bridge);

// The window's global, `window.runnerApp`: what its preload gives it.
import type { RunnerAppBridge } from '@runner/runner-app/runner-app.interface';

// What the preload gives the window: its calls to the main process, window.runnerApp.
declare global {
  interface Window {
    runnerApp: RunnerAppBridge;
  }
}

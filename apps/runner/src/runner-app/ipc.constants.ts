// What the Runner app's window and its main process speak on, apart from the app's other
// constants: the preload runs in a sandbox, where nothing but electron can be required, so its bundle
// takes this file whole — it imports nothing (preload.spec.ts holds it to that).
// The channels of its window (preload.ts): the view pushed and read, and what the window asks.
export const APP_CHANNELS = {
  view: 'runner-app:view',
  act: 'runner-app:act',
  pair: 'runner-app:pair',
  environment: 'runner-app:environment',
  copy: 'runner-app:copy',
  notifications: 'runner-app:notifications',
  confirmation: 'runner-app:confirmation',
  forgetConfirmation: 'runner-app:forget-confirmation',
  approveAgain: 'runner-app:approve-again',
} as const;

// The name the preload gives the window's calls: window.runnerApp.
export const APP_BRIDGE = 'runnerApp';

// The bridge of the dashboard's window (D180): window.tillerlyDesktop — This machine opened, the
// update read and followed, downloaded and installed by a restart, and this machine's API's start
// followed, tried again and its copy shown —, each channel its sender checked. Its presence says the
// dashboard runs in the application (the dashboard's lib/desktop reads it). It grows by addition only.
export const DESKTOP_CHANNELS = {
  openThisMachine: 'tillerly-desktop:open-this-machine',
  // Tillerly Desktop's update: its state read, and pushed on the same channel at each change;
  // the download, and Restart to update, asked.
  update: 'tillerly-desktop:update',
  downloadUpdate: 'tillerly-desktop:download-update',
  restartToUpdate: 'tillerly-desktop:restart-to-update',
  // This machine's API (D184): its start read, and pushed on the same channel at each
  // change; Try again, and the copy shown, asked once its start failed.
  start: 'tillerly-desktop:start',
  tryAgain: 'tillerly-desktop:try-again',
  showCopy: 'tillerly-desktop:show-copy',
} as const;

export const DESKTOP_BRIDGE = 'tillerlyDesktop';

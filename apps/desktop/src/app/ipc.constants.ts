// What the application's windows and its main process speak on, apart from the app's other
// constants: the preloads run in a sandbox, where nothing but electron can be required, so their bundles
// take this file whole — it imports nothing (preload.spec.ts holds it to that).
// The channels of a Machine confirmation's window (preload.ts, D160): what it shows, pushed and read,
// the person's answer, and that the window was brought in front again (its answers off a moment).
export const APP_CHANNELS = {
  view: 'runner-app:view',
  confirmation: 'runner-app:confirmation',
  shown: 'runner-app:shown',
} as const;

// The name the preload gives the window's calls: window.runnerApp.
export const APP_BRIDGE = 'runnerApp';

// The bridge of the dashboard's window (D180): window.tillerlyDesktop — the person's machine followed,
// acted on and changed (D206), the update read and followed, downloaded and installed by a restart, and
// this machine's API's start followed, tried again and its copy shown —, each channel its sender checked.
// Its presence says the dashboard runs in the application (the dashboard's lib/desktop reads it).
export const DESKTOP_CHANNELS = {
  // The person's machine: read, and pushed on the same channel at each change; an action of it, a change
  // of its settings, a kind of notification muted, a line it confirmed removed.
  machine: 'tillerly-desktop:machine',
  actOnMachine: 'tillerly-desktop:act-on-machine',
  changeMachine: 'tillerly-desktop:change-machine',
  muteNotification: 'tillerly-desktop:mute-notification',
  forgetConfirmation: 'tillerly-desktop:forget-confirmation',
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

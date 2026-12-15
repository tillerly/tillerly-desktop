// The bridge between Tillerly Desktop's main process and the dashboard's page (D180,
// `window.tillerlyDesktop`): what the application tells its windows. The page reads it, the main
// process writes it; D200 makes it the desktop's own contract once the desktop is a package.

// Where an update of Tillerly Desktop is, as the application tells its windows: none
// newer, one available, downloading, downloaded and ready for a restart, or a download that failed.
export const DESKTOP_UPDATE_PHASES = [
  'none',
  'available',
  'downloading',
  'ready',
  'failed',
] as const;

// Where this machine's API is, as the application tells the dashboard's window: its state read, its
// service installed, starting, ready, a start that failed, or — the API ready — the person's
// sign-in with the local secret refused; or a start that waits for the system's keychain, locked. An
// application signed in to an API it was given (--url, the release's) says ready at once.
export const DESKTOP_START_PHASES = [
  'reading',
  'installing',
  'starting',
  'ready',
  'failed',
  'sign_in_refused',
  'waiting_keychain',
] as const;

// What failed in a start of this machine's API, in three states: a migration, PostgreSQL, the API.
export const START_FAILURE_KINDS = ['migration', 'postgres', 'api'] as const;

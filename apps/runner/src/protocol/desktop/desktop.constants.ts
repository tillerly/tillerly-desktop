import { RUNNER_NAME_MAX } from '../runners/runners.constants';

// The desktop sign-in's headers (D175), the wire between Tillerly Desktop's main process and the
// API: in lower case, as Node reads them. The main process says `Tillerly-Client: desktop/<version>` on
// every request, and `Tillerly-Device-Name` on the routes that begin a sign-in; those answer the
// sign-in's token in `Tillerly-Sign-In-Token`, never in a cookie, and the main process strips that
// header from every answer before the window reads it. The token goes back as `Authorization: Bearer`.
export const DESKTOP_HEADERS = {
  client: 'tillerly-client',
  deviceName: 'tillerly-device-name',
  signInToken: 'tillerly-sign-in-token',
} as const;

// What `Tillerly-Client` says before the application's version (the API reads the version against
// its minimum).
export const DESKTOP_CLIENT_PREFIX = 'desktop/';

// The longest version a `Tillerly-Client` may name.
export const DESKTOP_VERSION_MAX = 50;

// `desktop/<version>`: a version of letters, digits, dots, pluses and dashes, as semver writes one.
export const DESKTOP_CLIENT = new RegExp(
  `^${DESKTOP_CLIENT_PREFIX}[0-9A-Za-z][0-9A-Za-z.+-]{0,${DESKTOP_VERSION_MAX - 1}}$`,
);

// The machine a desktop sign-in is of, as a Runner names its own (RUNNER_NAME_MAX).
export const DEVICE_NAME_MAX = RUNNER_NAME_MAX;

// A Tillerly Desktop older than the API supports (D173): any /api request whose
// `Tillerly-Client` names its version is answered 426 Upgrade Required, with this code and the
// version it must reach.
export const DESKTOP_UPDATE_REQUIRED = 'UPDATE_REQUIRED';
export const DESKTOP_UPDATE_REQUIRED_STATUS = 426;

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

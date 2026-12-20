// The wire between the Runner and its application on the same machine (D157, D160, D200): where the
// Runner keeps, under its data folder, the files its application reads, and what its control socket
// serves. The Runner writes them, Tillerly Desktop reads them, each parsing with this folder's schemas.
export const RUNNER_FILES = {
  folder: 'runner',
  // The control plane's URL and the token its pairing gave it (D71), read by the application to open
  // the notifications' stream with the Runner's token (D158).
  credentials: 'credentials.json',
  // Kept once a pairing was forgotten here — revoked, or Pair again… —, so that the application pairs by
  // itself a machine never paired, and one whose data folder is new, never one unpaired (D180).
  forgotten: 'forgotten.json',
  // The Unix socket the application reads the Runner's state on (D157).
  controlSocket: 'control.sock',
} as const;

// What the control socket serves (D157): the state now, and the state at each change, as server-sent
// events named CONTROL_EVENT; and its two writes (D160), the application's answer to a job waiting
// for its machine's confirmation and a confirmation removed.
export const CONTROL_PATHS = {
  status: '/status',
  watch: '/watch',
  confirmations: '/confirmations',
} as const;
export const CONTROL_EVENT = 'status';

// Why a job's lines are asked of its machine (D160): lines of its member's Policy, before its harness
// starts, or a command its member allowed in a Permission request during the session (D154). The
// application's window says one or the other.
export const CONFIRMATION_REASONS = ['policy', 'permission_request'] as const;

// The longest id of a job asked for or of a line confirmed (a UUID is 36).
export const CONFIRMATION_ID_MAX = 64;

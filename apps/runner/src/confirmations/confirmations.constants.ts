// The longest id of a job asked for or of a line confirmed (a UUID is 36).
export const CONFIRMATION_ID_MAX = 64;

// The command a machine with no Runner app confirms a line with (D160): its first argument.
export const POLICY_COMMAND = 'policy';
export const POLICY_CONFIRM_COMMAND = 'tillerly-runner policy confirm';

// The machine key's length, in bytes (D176): a secret of the machine's in a confirmation's
// pairing, which the control plane never knows.
export const MACHINE_KEY_BYTES = 32;

// What the log says when a reset's work after its answer failed: never the email, never the
// code.
export const PASSWORD_RESET_NOT_SENT =
  "A password reset's email was not sent: the person asks again";

// Where the resets are.
export const PASSWORD_RESETS_PATH = 'password-resets';

// The routes under PASSWORD_RESETS_PATH: the link's use, which begins a sign-in (D175).
export const PASSWORD_RESET_ROUTES = { use: 'use' } as const;

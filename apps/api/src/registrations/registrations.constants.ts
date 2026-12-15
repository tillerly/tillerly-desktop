// What the log says when a registration's work after its answer failed: never the email, never
// the code.
export const REGISTRATION_NOT_SENT = "A registration's email was not sent: the person asks again";

// Where the registrations are.
export const REGISTRATIONS_PATH = 'registrations';

// The routes under REGISTRATIONS_PATH: the code's check, which begins a sign-in (D175).
export const REGISTRATION_ROUTES = { verify: 'verify' } as const;

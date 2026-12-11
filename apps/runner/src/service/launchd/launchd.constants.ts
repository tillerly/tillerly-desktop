// The services on macOS (D78): launchd agents of the user's login session, one per service and
// user, each its label (ServiceIdentity: the Runner's, the API's).

// Where their files are, under the user's home; their logs are each service's.
export const LAUNCH_AGENTS_DIR = ['Library', 'LaunchAgents'];

// launchd may still be stopping the service it was told to boot out: bootstrap is asked again, this
// many times, this far apart.
export const BOOTSTRAP_ATTEMPTS = 10;
export const BOOTSTRAP_RETRY_MS = 500;
// Bootstrapped, the Runner is started a moment later: install waits this long, at most, to say so.
export const STARTED_ATTEMPTS = 20;
export const STARTED_RETRY_MS = 250;
// Booted out, the Runner stops its sessions before it ends, and launchd holds the service until it
// has (state = SIGTERMed): stop waits this long, at most, for it to be gone.
export const STOPPED_ATTEMPTS = 40;
export const STOPPED_RETRY_MS = 250;

// What launchctl print says of a service whose process runs.
export const LAUNCHD_RUNNING = /^\s*state = running$/m;
// What launchctl print-disabled says of a service once stop disabled it (D157): its label quoted,
// then "disabled" on macOS 13 and later, "true" before.
export const LAUNCHD_DISABLED_STATES = ' => (disabled|true)';

// The characters XML does not take as text.
export const XML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

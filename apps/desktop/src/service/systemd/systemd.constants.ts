// The services on Linux (D78): units of systemd --user, one per service and user, each its
// unit (ServiceIdentity: the Runner's, the API's).

// Where their units are, under the user's home, and how a unit's logs are read.
export const SYSTEMD_USER_DIR = ['.config', 'systemd', 'user'];
export const SYSTEMD_LOGS = 'journalctl --user -u';
// A user whose services systemd runs with nobody logged in has a file here (loginctl enable-linger).
export const LINGER_DIR = '/var/lib/systemd/linger';

// What systemd reads inside a quoted word: \ and " escaped, a newline as \n, % doubled (a specifier
// otherwise); in ExecStart, $ doubled too (a variable otherwise), never in Environment=.
export const QUOTED_ESCAPES: Readonly<Record<string, string>> = {
  '\\': '\\\\',
  '"': '\\"',
  '\n': '\\n',
  '%': '%%',
};
export const COMMAND_ESCAPES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(QUOTED_ESCAPES).concat([['$', '$$']]),
);
// The same, read back.
export const UNESCAPES: Readonly<Record<string, string>> = {
  '\\\\': '\\',
  '\\"': '"',
  '\\n': '\n',
  '%%': '%',
};
// A variable of a unit written by SystemdUnitUtils.
export const ENVIRONMENT_LINE = /^Environment="([A-Za-z_][A-Za-z0-9_]*)=(.*)"$/;

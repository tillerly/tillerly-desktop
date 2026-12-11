import type { RunnerEdition } from '../config/config.types';
import { RUNNER_BIN, RUNNER_SERVICE_INSTALL } from '../protocol/runners/runners.constants';
import type { ServiceIdentity } from './service.interface';

// The options of the service's commands (runner/main.ts): status's, and env's.
export const SERVICE_OPTIONS = { json: '--json', set: '--set', unset: '--unset' } as const;

// How the service starts the Runner: it never asks to be paired there.
export const SERVICE_FLAG = '--service';

// Tillerly Desktop's runtime of the Runner: Electron's own binary, run as Node by this
// variable. A Runner's command the application runs is given it, and the service records it.
export const RUN_AS_NODE_VARIABLE = 'ELECTRON_RUN_AS_NODE';
export const RUN_AS_NODE_VALUE = '1';

// On Linux the application is an AppImage, mounted at a path that changes at each of its
// starts: its runtime names the file in this variable, and the service runs that file itself with
// this flag — its main process then starts the Runner as Node —, its main process told to need no
// display, since a service of the user may have none.
export const APPIMAGE_VARIABLE = 'APPIMAGE';
export const RUNNER_SERVICE_FLAG = '--runner-service';
export const NO_DISPLAY_FLAG = '--ozone-platform=headless';

// The DI token of the service managers, one per platform (ServiceManagers).
export const SERVICE_MANAGER_LIST = Symbol('SERVICE_MANAGER_LIST');

// The DI token of the service a module's commands write (ServiceIdentity): the Runner's, by its
// edition, in ServiceModule; the API's in ApiCommandsModule.
export const SERVICE_IDENTITY = Symbol('SERVICE_IDENTITY');

// The application's API's command: tillerly-runner api install | … and, what its service
// runs, tillerly-runner api --service; on Linux the AppImage is given --api-service.
export const API_COMMAND = 'api';
export const API_SERVICE_FLAG = '--api-service';

// The Runner's service, by edition: development's keeps the labels it always had — and removes
// the service of its former name (D124) —; the application's has labels of its own, so that both run
// at once, and its log beside the API's in the application's folder of logs.
export const RUNNER_SERVICES: Readonly<Record<RunnerEdition, ServiceIdentity>> = {
  development: {
    label: 'tillerly.runner',
    unit: 'tillerly-runner.service',
    logs: ['Library', 'Logs', 'tillerly-runner.log'],
    description: 'Tillerly Runner',
    installCommand: RUNNER_SERVICE_INSTALL,
    arguments: [SERVICE_FLAG],
    appImageFlag: RUNNER_SERVICE_FLAG,
    former: { label: 'ai-triage-workflow.runner', unit: 'ai-triage-runner.service' },
  },
  application: {
    label: 'app.tillerly.desktop.runner',
    unit: 'tillerly-desktop-runner.service',
    logs: ['Library', 'Logs', 'Tillerly', 'runner.log'],
    description: 'Tillerly Runner',
    installCommand: RUNNER_SERVICE_INSTALL,
    arguments: [SERVICE_FLAG],
    appImageFlag: RUNNER_SERVICE_FLAG,
    former: null,
  },
};

// The application's API's service: the application's only — development runs its API with
// npm run dev.
export const API_SERVICE: ServiceIdentity = {
  label: 'app.tillerly.desktop.api',
  unit: 'tillerly-desktop-api.service',
  logs: ['Library', 'Logs', 'Tillerly', 'api.log'],
  description: 'Tillerly API',
  installCommand: `${RUNNER_BIN} ${API_COMMAND} install`,
  arguments: [API_COMMAND, SERVICE_FLAG],
  appImageFlag: API_SERVICE_FLAG,
  former: null,
};

// What the service records of the terminal it is installed from, when set: where the
// harness and Node are found, Caddy's own authority and the language; beside them, always,
// the data directory, and the names --env gives.
export const SERVICE_ENVIRONMENT: readonly string[] = ['PATH', 'NODE_EXTRA_CA_CERTS', 'LANG'];
export { DATA_DIR_VARIABLE } from '../config/config.constants';

// A value a service's file cannot hold whole: a control character but the tab (a carriage return
// ends a line of systemd's unit, and XML takes neither it nor the others).
export const CONTROL_CHARACTERS = /[\u0000-\u0008\u000a-\u001f\u007f]/;

// What launchctl, systemctl and plutil are given of the Runner's environment: where the commands
// are, whose session it is, and the user's bus systemctl --user reaches its manager through.
export const SERVICE_MANAGER_ENVIRONMENT: readonly string[] = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'LANG',
  'XDG_RUNTIME_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
];

// What the commands answer (ServiceReportUtils).
export const SERVICE_SAID = {
  installed: 'Installed and started.',
  started: 'Started: it starts at every login again.',
  restarted: 'Restarted.',
  // service env (D157): the service written again with its variables changed, and started again.
  changed: 'Its variables changed: it was written again and restarted.',
  // The same on a service stopped until start: written, not started.
  changedStopped: `Its variables changed: it was written again, and stays stopped until ${RUNNER_BIN} service start.`,
  stopped: `Stopped: it stays stopped, at login too, until ${RUNNER_BIN} service start.`,
  // What status says of a service stopped until start (D157).
  stoppedFact: `no: stopped until ${RUNNER_BIN} service start`,
  removed: `Stopped and removed. Its pairing is kept: ${RUNNER_BIN} runs it in a terminal.`,
  absent: 'Not installed: nothing to remove.',
  notInstalled: `Not installed. Install it with: ${RUNNER_SERVICE_INSTALL}`,
  // A service of the Runner's former name, ai-triage-runner (D124).
  former: `A service of the Runner's former name, ai-triage-runner, is still installed and may hold this pairing: ${RUNNER_SERVICE_INSTALL} or ${RUNNER_BIN} service uninstall removes it.`,
  notPaired: `not paired: pair it in a terminal (${RUNNER_BIN} --url <control plane>), then run ${RUNNER_SERVICE_INSTALL} again`,
  yes: 'yes',
  no: 'no',
  lingeringOn: 'on: it runs with nobody logged in',
  lingeringOff:
    'off: it runs while you are logged in (loginctl enable-linger keeps it running after)',
} as const;

// The width of a fact's label in what the commands print, so that the values line up.
export const LABEL_WIDTH = 11;

export const YES_NO: Readonly<Record<`${boolean}`, string>> = {
  true: SERVICE_SAID.yes,
  false: SERVICE_SAID.no,
};

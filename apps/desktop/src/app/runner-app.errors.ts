import { RejectedError } from '../common/domain-error';

// The login agent and the launcher are written for macOS and Linux only (D157).
export class RunnerAppPlatformUnsupported extends RejectedError {
  readonly code = 'RUNNER_APP_PLATFORM_UNSUPPORTED';
  constructor(platform: string) {
    super(`No Runner app on ${platform}: macOS and Linux only`);
  }
}

// A write the Runner did not take on its control socket (D160): the session it answered ended
// meanwhile, the line was removed already, or the Runner stopped.
export class RunnerWriteRefused extends RejectedError {
  readonly code = 'RUNNER_WRITE_REFUSED';
  constructor(what: string) {
    super(`The Runner did not take ${what}: the session ended, or the Runner stopped`);
  }
}

// One command of the Runner at a time (D157): the menu and the window offer none while one runs, and
// one asked all the same — a second click, a window behind — is refused.
export class RunnerAppBusy extends RejectedError {
  readonly code = 'RUNNER_APP_BUSY';
  constructor(busy: string) {
    super(`The Runner app is ${busy}: one command at a time`);
  }
}

// Update is offered only when the registry has a newer version.
export class RunnerAppNoUpdate extends RejectedError {
  readonly code = 'RUNNER_APP_NO_UPDATE';
  constructor() {
    super('No newer version of Tillerly Desktop to download or to restart to');
  }
}

// A box of the window's Notifications changed before the member's mutes were read (D161): the window
// offers none then.
export class NotificationMutesNotRead extends RejectedError {
  readonly code = 'NOTIFICATION_MUTES_NOT_READ';
  constructor() {
    super('The notification mutes were not read from the control plane yet');
  }
}

// The application signs in to one control plane (D180): the release's build names it, --url in
// development. A start that named none forwards nothing.
export class ControlPlaneNotNamed extends RejectedError {
  readonly code = 'CONTROL_PLANE_NOT_NAMED';
  constructor() {
    super('No control plane: this build names none, and no --url was given');
  }
}

// The dashboard in development is Vite's server, which TILLERLY_DASHBOARD_SERVER names.
export class DashboardServerNotNamed extends RejectedError {
  readonly code = 'DASHBOARD_SERVER_NOT_NAMED';
  constructor() {
    super('No dashboard server: TILLERLY_DASHBOARD_SERVER names none');
  }
}

// The approval of this machine's Runner moves as its state machine says (D180, APPROVAL_TRANSITIONS): an
// approval asked while one is under way is refused.
export class ApprovalTransitionRefused extends RejectedError {
  readonly code = 'APPROVAL_TRANSITION_REFUSED';
  constructor(from: string, to: string) {
    super(`The pairing's approval cannot go from ${from} to ${to}`);
  }
}

// What the Runner the end-to-end tests stand in printed of its service, unread by its schema.
export class ServiceCommandsNotRead extends RejectedError {
  readonly code = 'SERVICE_COMMANDS_NOT_READ';
  constructor(command: string) {
    super(`The test Runner's ${command} printed no report`);
  }
}

// The services of the test Runner asked of an application whose tests name none (TestRunnerUtils).
export class TestRunnerNotNamed extends RejectedError {
  readonly code = 'TEST_RUNNER_NOT_NAMED';
  constructor() {
    super('No test Runner is named: the services are the machine’s');
  }
}

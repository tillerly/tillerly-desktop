import type { DomainError } from '../common/domain-error';
import type { ServiceCommand } from './service.types';

// What a command of the service was asked (runner/main.ts): its name and its options — install's
// --env names, status's --json, env's --set and --unset names.
export interface ServiceRequest {
  command: ServiceCommand;
  env: string[];
  set: string[];
  unset: string[];
  json: boolean;
}

// What the service starts, and with what: the Node that ran service install, the
// Runner's real path and --service; the variables it records, their values included — its file is
// the user's only.
export interface ServiceUnit {
  program: string[];
  environment: Record<string, string>;
}

// What runs the Runner as a service (ServiceProgramUtils): its program, and the variables
// that program needs, which the service records beside the others.
export interface ServiceRuntime {
  program: string[];
  environment: [string, string][];
}

// The service as its manager knows it: whether its file is there, whether it starts at login (false
// once stopped until start, D157) and it runs, where its file and its logs are, the variables its file states (only their names and the data directory are ever said),
// on Linux whether it runs with nobody logged in (lingering; null where there is no such thing), and
// whether a service of the Runner's former name (D124) is still installed beside it.
export interface ServiceState {
  installed: boolean;
  enabled: boolean;
  running: boolean;
  file: string;
  logs: string;
  environment: Record<string, string>;
  lingering: boolean | null;
  former: boolean;
}

// What service install is refused on (ServiceInstallUtils): where the Runner runs from, whether it
// is paired, the --env names this terminal does not set, and the variables to record whose value a
// service's file cannot hold.
export interface InstallFacts {
  paired: boolean;
  missing: string[];
  unwritable: string[];
}

// One rule of service install: when it does not hold, its refusal.
export interface InstallRule {
  holds: (facts: InstallFacts) => boolean;
  refusal: (facts: InstallFacts) => DomainError;
}

// What service env is refused on (ServiceEnvironmentUtils, D157): the names it may not change — the
// service's own —, the --set names this process does not set, and the values a service's file cannot
// hold.
export interface EnvironmentFacts {
  reserved: string[];
  missing: string[];
  unwritable: string[];
}

// One rule of service env: when it does not hold, its refusal.
export interface EnvironmentRule {
  holds: (facts: EnvironmentFacts) => boolean;
  refusal: (facts: EnvironmentFacts) => DomainError;
}

// One rule of start, stop and restart (ServiceControlUtils): when the service does not meet it, its
// refusal.
export interface ControlRule {
  holds: (state: ServiceState) => boolean;
  refusal: () => DomainError;
}

// launchd's file of the service (LaunchdPlistUtils): its label, what it runs, where its output goes,
// and the command its header says writes it again.
export interface LaunchdJob {
  label: string;
  unit: ServiceUnit;
  logs: string;
  installCommand: string;
}

// A service the commands of this module write (D184): the Runner's — development's, or the
// application's — or the application's API's, each under labels of its own so that one installation
// and npm run dev run at once. Its launchd label and systemd unit, launchd's log file under the home,
// systemd's description, the command its files say writes them, what the program it runs is given
// after its script (the Runner's --service, the API's api --service), the flag an AppImage is given to
// run it as Node, and the service its former name left (D124), if any.
export interface ServiceIdentity {
  label: string;
  unit: string;
  logs: readonly string[];
  description: string;
  installCommand: string;
  arguments: readonly string[];
  appImageFlag: string;
  former: FormerService | null;
}

// A service of a former name (D124): removed by install and uninstall, so that two Runners never hold
// one pairing.
export interface FormerService {
  label: string;
  unit: string;
}

// What service status --json says beside the service's state (ServiceReportUtils.report): the data
// directory it records, the day its pairing was made, the variables the member chose by their names.
export interface ReportFacts {
  dataDir: string;
  pairedAt: string | null;
  variables: string[];
}

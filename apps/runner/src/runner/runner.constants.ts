import { RUNNER_BIN } from '../protocol/runners/runners.constants';

// What the Runner answers arguments it cannot read (runner/main.ts).
export const RUNNER_USAGE = `Usage: ${RUNNER_BIN} [--url <control plane>] [--name <machine>] [--no-browser] (in the repository: npm run runner -- …), or ${RUNNER_BIN} service install [--env NAME]… | uninstall | status [--json] | start | stop | restart | env [--set NAME]… [--unset NAME]…, or ${RUNNER_BIN} api install | uninstall | status [--json] | start | stop | restart | --service, or ${RUNNER_BIN} app [--url <control plane>] | app uninstall, or ${RUNNER_BIN} policy confirm [--secret NAME] '<command>', or ${RUNNER_BIN} config show | <harness>-path <path> | --unset | cache|no-read|variable add|remove <value>, or ${RUNNER_BIN} --version`;

// The first argument of a command of the Runner's service of the user: tillerly-runner service …
export const SERVICE_COMMAND = 'service';

// The first argument that prints the package's version and ends (D117): tillerly-runner --version.
export const VERSION_COMMAND = '--version';

// The hosts a control plane may be reached on in plain http (D76): this machine, where nothing
// travels on a network.
export const PLAIN_HTTP_HOSTS: readonly string[] = ['127.0.0.1', 'localhost'];

// What Nest says of its own start — its modules loaded one by one —, which the member's terminal does
// not show: the Runner's own lines are what they read there.
export const NEST_START_CONTEXTS: ReadonlySet<string> = new Set(['NestFactory', 'InstanceLoader']);

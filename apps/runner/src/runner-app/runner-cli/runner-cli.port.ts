import type { CommandResult, PairingRun } from '../runner-app.interface';

// The Runner the app drives (D157): its own command, run by the Node that ran tillerly-runner app,
// or, installed, by the application's own binary as Node — the service's commands, the
// Runner in a terminal's mode to be paired. The app touches launchd and systemd only through the
// Runner's command: one place knows the service.
export abstract class RunnerCli {
  // tillerly-runner <args>, the variables given set beside the app's own (env --set's values).
  abstract run(
    args: readonly string[],
    given: Readonly<Record<string, string>>,
    timeoutMs: number,
  ): Promise<CommandResult>;

  // What tillerly-runner <args> printed on its standard output, whole: what is read from it (status
  // --json) is not mixed with what Node or the Runner warn of on the other.
  abstract printed(args: readonly string[], timeoutMs: number): Promise<string>;

  // tillerly-runner --url <control plane> --no-browser, until it is stopped.
  abstract pair(url: string): PairingRun;
}

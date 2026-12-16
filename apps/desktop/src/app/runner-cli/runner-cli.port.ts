import type { ConfigAnswer } from '../machine/machine.interface';
import type { PairingRun } from '../runner-app.interface';

// The Runner's own command, which the application runs by its binary as Node on the Runner's bundle
// (D157, D200): what is the Runner's alone goes through it — its pairing, in a terminal's mode until it is
// paired, and the machine's settings, whose file it alone writes (D176, D206). The services of the user
// are the application's to write (ServiceCommands).
export abstract class RunnerCli {
  // tillerly-runner --url <control plane> --no-browser, until it is stopped.
  abstract pair(url: string): PairingRun;

  // tillerly-runner config <words> --json: whether it did it, and the settings after it. It works with the
  // Runner stopped.
  abstract config(words: readonly string[]): Promise<ConfigAnswer>;
}

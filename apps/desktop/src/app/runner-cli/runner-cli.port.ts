import type { PairingRun } from '../runner-app.interface';

// The Runner the application pairs (D157, D200): its own command, run by the application's binary as
// Node on the Runner's bundle, in a terminal's mode until it is paired. What is the Runner's alone —
// its pairing — goes through it; the services of the user are the application's to write
// (ServiceCommands).
export abstract class RunnerCli {
  // tillerly-runner --url <control plane> --no-browser, until it is stopped.
  abstract pair(url: string): PairingRun;
}

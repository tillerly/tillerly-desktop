// Where the CLI of a harness is on the machine that runs the job: the Runner finds it itself, through
// the adapter's detection, so that the job names the harness by its key only: the path the machine's
// settings name (ConfiguredHarnessBinaries, D176), never the control plane's.
export abstract class HarnessBinaries {
  // The CLI of the harness of that key on this machine; null when it is not found.
  abstract find(key: string): Promise<string | null>;
}

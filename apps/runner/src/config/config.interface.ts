import type { RunnerEdition, RunnerMode } from './config.types';

// What the data directory is read from (dataDirOf): the edition the Runner runs in, the platform, the
// user's home, and the environment (TILLERLY_DATA_DIR, XDG_DATA_HOME).
export interface DataDirFacts {
  edition: RunnerEdition;
  platform: NodeJS.Platform;
  homeDir: string;
  environment: Readonly<Record<string, string | undefined>>;
}

// Where the Runner keeps its files on its member's machine: in the data directory (TILLERLY_DATA_DIR,
// else its edition's folder: ~/.tillerly in development, the application's folder installed), as
// the API keeps its own, for one machine may run both.
export interface RunnerConfig {
  // Where it runs: development's, or Tillerly Desktop's installed — the folder, the services'
  // labels.
  edition: RunnerEdition;
  dataDir: string;
  // The private folder of each run, removed when it ends (RunFilesSweepService sweeps the rest).
  runsDir: string;
  // Where the planner and the publisher of each plan work: plans/<id> inside it.
  plansDir: string;
  // The machine's temporary folder (TMPDIR, else the system's): each run's own TMPDIR is
  // tillerly-run-<runId> inside it, removed with the run (D176).
  tmpDir: string;
  // The user the Runner runs as: a run's TMPDIR is a folder of theirs alone.
  uid: number;
  // Where the Runner keeps its own clones of a member's projects of the code host, and their worktrees
  // (D83): beside the data directory, never in it, since a confined session reads nothing there.
  clonesDir: string;
  // The control plane's URL and the token its pairing gave it (<dataDir>/runner/credentials.json,
  // D71): written once its pairing code is approved (D75), read before every request, removed when
  // the Runner is told it was revoked.
  credentialsPath: string;
  // What it keeps across its restarts (<dataDir>/runner): its reports not taken yet with the runs they
  // are of, and the MCP servers sessions met that no list names.
  journalPath: string;
  unlistedServersPath: string;
  // The Unix socket the Runner app reads its state on (<dataDir>/runner/control.sock, D157).
  controlSocketPath: string;
  // What this machine confirmed its member's Policy may run outside the sandbox
  // (<dataDir>/runner/confirmations.json, D160): read before every job.
  confirmationsPath: string;
  // The machine key (<dataDir>/runner/machine.key, D176): a secret of the machine's in a
  // confirmation's pairing, made at its first use, never sent.
  machineKeyPath: string;
  // The machine's settings (<dataDir>/runner/settings.json, D176): written by the Runner only.
  machineSettingsPath: string;
  // The control plane it asks to be paired with when started with no --url: this machine's API.
  localApiUrl: string;
  // The platform it runs on: how a session's sandbox reads a name of any folder (SANDBOX_NAMES).
  platform: NodeJS.Platform;
  // The API of the Tillerly checkout it runs from (npm run dev, npm run runner), whose
  // `.env` holds the service's secrets; null for a Runner installed on its own.
  serviceApiDir: string | null;
  // Its package's version, which its hello says (D117).
  version: string;
  // The Runner's own environment, read once: what a harness's start reads its configuration folder
  // from (`HarnessStartInput.environment`).
  environment: Readonly<Record<string, string | undefined>>;
}

// How this Runner process was started (tillerly-runner --url … --name … --no-browser; npm run runner
// -- … in the repository): the control plane it asks to be paired with until it is (then its
// credentials name it), and whether --url named it; its machine's name; whether it may open the
// browser on its pairing's link (D77); and whether its service started it (--service).
export interface RunnerStartOptions {
  url: string;
  urlGiven: boolean;
  name: string;
  browser: boolean;
  mode: RunnerMode;
}

// The machine and the process a command of the Runner runs in, read once (RUNNER_HOST): what its
// service of the user is written from — the Node running it and the Runner's real path, the
// user's home and id, and the variables of its environment, of which the service records only some.
export interface RunnerHost {
  platform: NodeJS.Platform;
  homeDir: string;
  uid: number;
  user: string;
  node: string;
  script: string;
  environment: Readonly<Record<string, string | undefined>>;
}

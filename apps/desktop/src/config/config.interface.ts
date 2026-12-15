import type { RunnerEdition } from './config.types';

// What the data directory is read from (dataDirOf): the edition the Runner runs in, the platform, the
// user's home, and the environment (TILLERLY_DATA_DIR, XDG_DATA_HOME).
export interface DataDirFacts {
  edition: RunnerEdition;
  platform: NodeJS.Platform;
  homeDir: string;
  environment: Readonly<Record<string, string | undefined>>;
}

// Where Tillerly Desktop and the Runner it pairs keep their files on the person's machine (D200): the
// data directory (TILLERLY_DATA_DIR, else its edition's folder: ~/.tillerly in development, the
// application's folder installed), and what the application reads in it of the Runner's.
export interface RunnerConfig {
  // Where it runs: development's, or Tillerly Desktop's installed — the folder, the services'
  // labels.
  edition: RunnerEdition;
  dataDir: string;
  // The user it runs as: the owner of the services and of their files.
  uid: number;
  // The Runner's pairing (<dataDir>/runner/credentials.json, D71): read, never written, to sign the
  // notifications' stream and mutes with the Runner's token.
  credentialsPath: string;
  // The Unix socket the application reads the Runner's state on (<dataDir>/runner/control.sock, D157).
  controlSocketPath: string;
  // The platform it runs on: which manager writes the services.
  platform: NodeJS.Platform;
  // Tillerly Desktop's version (D117).
  version: string;
  // The application's own environment, read once.
  environment: Readonly<Record<string, string | undefined>>;
}

// The machine and the process the services are written from, read once (RUNNER_HOST): the binary
// running it — the application's, run as Node by the services —, the folder of the application's
// bundles (D200), the user's home and id, and the variables of its environment, of which a service
// records only some.
export interface RunnerHost {
  platform: NodeJS.Platform;
  homeDir: string;
  uid: number;
  user: string;
  node: string;
  bundleDir: string;
  environment: Readonly<Record<string, string | undefined>>;
}

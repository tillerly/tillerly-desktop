// How this Runner process was started: in a terminal, where its member reads a pairing code
// and a browser opens; or by its service of the user (--service), where nobody reads one.
export type RunnerMode = 'terminal' | 'service';

// Where the Runner's code runs: from the repository or its build, development's; inside Tillerly
// Desktop installed, the application's — its folder, its services' labels.
export type RunnerEdition = 'development' | 'application';

// The application's folder on one platform, from the home and the environment (APPLICATION_FOLDERS).
export type ApplicationFolderOf = (
  homeDir: string,
  environment: Readonly<Record<string, string | undefined>>,
) => string;

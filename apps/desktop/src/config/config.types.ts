// Where the Runner's code runs: from the repository or its build, development's; inside Tillerly
// Desktop installed, the application's — its folder, its services' labels.
export type RunnerEdition = 'development' | 'application';

// The application's folder on one platform, from the home and the environment (APPLICATION_FOLDERS).
export type ApplicationFolderOf = (
  homeDir: string,
  environment: Readonly<Record<string, string | undefined>>,
) => string;

import { join } from 'node:path';
import type { ApplicationFolderOf } from './config.types';

// The Runner's own server listens on this machine only: its tools and its relay are its sessions'
// (D86, D94).
export const LOCAL_HOST = '127.0.0.1';

// The tokens of what this process was configured with: its configuration (RunnerConfig), the options
// it was started with (RunnerStartOptions), and the machine and the process a command runs in
// (RunnerHost), provided to the commands of the service only (ServiceModule): a Runner holds no copy of
// its environment.
export const RUNNER_CONFIG = Symbol('RUNNER_CONFIG');
export const RUNNER_HOST = Symbol('RUNNER_HOST');

// Where the Runner keeps its files, by the variable that names the folder (TILLERLY_DATA_DIR), else by
// its edition: development's folder under the home, the application's below.
export { DATA_DIR_VARIABLE } from '../bridge/bridge.constants';
export const DEVELOPMENT_DATA_DIR = '.tillerly';

// The archive Tillerly Desktop installed holds its code in (electron-builder's app.asar): a file of the
// Runner inside it runs in the application's edition.
export const APPLICATION_ARCHIVE = 'app.asar';

// The application's folder by platform: macOS's Application Support, which Electron names after
// the product; Linux's XDG data folder ($XDG_DATA_HOME, else ~/.local/share).
export const APPLICATION_FOLDERS: Readonly<Record<string, ApplicationFolderOf>> = {
  darwin: (homeDir) => join(homeDir, 'Library', 'Application Support', 'Tillerly'),
  linux: (homeDir, environment) =>
    join(environment.XDG_DATA_HOME ?? join(homeDir, '.local', 'share'), 'tillerly'),
};

// Tillerly Desktop's package, whose version is the application's (D200).
export const DESKTOP_PACKAGE = '@tillerly/desktop';

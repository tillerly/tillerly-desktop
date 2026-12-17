import { join } from 'node:path';
import type { ApplicationFolderOf } from './config.types';

// The Runner's own server listens on this machine only: its tools and its relay are its sessions'
// (D86, D94).
export const LOCAL_HOST = '127.0.0.1';
// The API's port on this machine when TILLERLY_PORT names none: the control plane a Runner started with
// no --url asks to be paired by (resolvePort).
export const DEFAULT_PORT = 4100;

// The tokens of what this process was configured with: its configuration (RunnerConfig), the options
// it was started with (RunnerStartOptions).
export const RUNNER_CONFIG = Symbol('RUNNER_CONFIG');
export const RUNNER_START_OPTIONS = Symbol('RUNNER_START_OPTIONS');

// Where the Runner keeps its files, by the variable that names the folder (TILLERLY_DATA_DIR), else by
// its edition: development's folder under the home, the application's below.
export const DATA_DIR_VARIABLE = 'TILLERLY_DATA_DIR';
export const DEVELOPMENT_DATA_DIR = '.tillerly';

// How a checkout runs one of the Runner's own commands (policy confirm, config …), from its folder: an
// installed Runner is on no PATH, and what its person does is in Tillerly Desktop.
export const CHECKOUT_RUNNER_COMMAND = 'npm run runner --';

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

// The suffix of a macOS application's bundle: the folder a binary of Tillerly's, or of Electron's in
// a checkout, runs from (D203).
export const APP_BUNDLE_SUFFIX = '.app';

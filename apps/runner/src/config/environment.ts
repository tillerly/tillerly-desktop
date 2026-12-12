import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import {
  APPLICATION_ARCHIVE,
  APPLICATION_FOLDERS,
  DATA_DIR_VARIABLE,
  DEFAULT_PORT,
  DEVELOPMENT_DATA_DIR,
} from './config.constants';
import type { DataDirFacts } from './config.interface';
import type { RunnerEdition } from './config.types';

// The edition a file of the Runner runs in: inside an application's archive (app.asar),
// Tillerly Desktop's; anywhere else — the repository, its build —, development's.
const EDITIONS: Readonly<Record<`${boolean}`, RunnerEdition>> = {
  true: 'application',
  false: 'development',
};

// Where the Runner runs and keeps its files, read from the environment as the API reads it — each
// package's own copy (D96) —: its edition, its data directory and the API's port.
//
// The edition of a file of the Runner, by the archive it is in.
export const editionOf = (dir: string): RunnerEdition =>
  EDITIONS[`${dir.split(sep).includes(APPLICATION_ARCHIVE)}`];

// The folder each edition keeps its files in, when TILLERLY_DATA_DIR names none: development's
// ~/.tillerly, which the API of npm run dev shares; the application's own folder — macOS's
// ~/Library/Application Support/Tillerly, Linux's $XDG_DATA_HOME/tillerly —, which the Runner of the
// application, its API, PostgreSQL and the backups share, so that one installation and npm run dev
// run at once.
const DATA_DIRS: Readonly<Record<RunnerEdition, (facts: DataDirFacts) => string>> = {
  development: (facts) => join(facts.homeDir, DEVELOPMENT_DATA_DIR),
  application: (facts) => applicationFolderOf(facts),
};

export const applicationFolderOf = (facts: DataDirFacts): string =>
  (APPLICATION_FOLDERS[facts.platform] ?? APPLICATION_FOLDERS.linux)(
    facts.homeDir,
    facts.environment,
  );

export const dataDirOf = (facts: DataDirFacts): string =>
  resolve(facts.environment[DATA_DIR_VARIABLE] ?? DATA_DIRS[facts.edition](facts));

// Where the Runner keeps its files (TILLERLY_DATA_DIR, else its edition's folder): its credentials
// and journal, its runs' files and the planner's folders, and beside it its clones. On a machine
// that runs both, the API reads the same variable, so both keep their files in one folder.
export const resolveDataDir = (): string =>
  dataDirOf({
    edition: editionOf(__dirname),
    platform: process.platform,
    homeDir: homedir(),
    environment: process.env,
  });

// The API's port on this machine (TILLERLY_PORT), which a Runner started with no --url asks.
export const resolvePort = (): number => Number(process.env.TILLERLY_PORT ?? DEFAULT_PORT);

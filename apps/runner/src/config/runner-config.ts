import { existsSync, readFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { RUNNER_FILES } from '../protocol/control/control.constants';
import { RUNNER_PACKAGE } from '../protocol/runners/runners.constants';
import { APP_BUNDLE_SUFFIX, LOCAL_HOST } from './config.constants';
import { runnerPackageSchema } from './config.validators';
import { editionOf, resolveDataDir, resolvePort } from './environment';
import type { RunnerConfig } from './config.interface';

// The Runner's configuration, read from its environment and its install: its folders and files
// under the data directory, the local API's URL, its package's version, the checkout's API it
// serves, and the host its service is installed for.
//
// Where a Runner whose data directory is this one keeps its credentials: its own (RunnerConfig), or
// the one its service records.
export const credentialsPathOf = (dataDir: string): string =>
  join(dataDir, RUNNER_FILES.folder, RUNNER_FILES.credentials);

// Where it is kept that a pairing was forgotten, beside the credentials it removed.
export const forgottenPathOf = (credentialsPath: string): string =>
  join(dirname(credentialsPath), RUNNER_FILES.forgotten);

// The API of the checkout a folder is in — the first folder above it that holds both apps/api and
// apps/runner —, or null when it is in none.
export const serviceApiDirOf = (from: string): string | null => {
  const { root } = parse(from);
  for (let dir = from; dir !== root; dir = dirname(dir)) {
    if (
      existsSync(join(dir, 'apps', 'api', 'package.json')) &&
      existsSync(join(dir, 'apps', 'runner', 'package.json'))
    ) {
      return join(dir, 'apps', 'api');
    }
  }
  return null;
};

// The version of the Runner's package (D117): the first package.json above a folder that is the
// Runner's own — from its sources, its build or the package npm installed alike.
export const packageVersionOf = (from: string): string => {
  const { root } = parse(from);
  for (let dir = from; dir !== root; dir = dirname(dir)) {
    const file = join(dir, 'package.json');
    const found =
      existsSync(file) && runnerPackageSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
    if (found && found.name === RUNNER_PACKAGE) {
      return found.version;
    }
  }
  throw new Error(`No package.json of ${RUNNER_PACKAGE} above ${from}`);
};

// The application a Runner runs within (D203), which no session of its reads: the `.app` bundle its
// binary is in on macOS — Tillerly's installed, Electron's in a checkout —, and the AppImage on Linux
// that started it; none for a Runner Node itself runs. Its signed binary run as Node by a session
// would read what macOS's keychain trusts that binary with.
export const applicationPathsOf = (execPath: string, appImage: string | undefined): string[] => {
  const { root } = parse(execPath);
  const bundles: string[] = [];
  for (let dir = dirname(execPath); dir !== root; dir = dirname(dir)) {
    if (dir.endsWith(APP_BUNDLE_SUFFIX)) {
      bundles.push(dir);
    }
  }
  return bundles.slice(-1).concat(appImage === undefined || appImage === '' ? [] : [appImage]);
};

export const loadRunnerConfig = (): RunnerConfig => {
  const dataDir = resolveDataDir();
  return {
    edition: editionOf(__dirname),
    dataDir,
    runsDir: join(dataDir, 'runs'),
    plansDir: join(dataDir, 'plans'),
    tmpDir: tmpdir(),
    uid: userInfo().uid,
    clonesDir: `${dataDir}-clones`,
    credentialsPath: credentialsPathOf(dataDir),
    journalPath: join(dataDir, RUNNER_FILES.folder, 'journal.json'),
    unlistedServersPath: join(dataDir, RUNNER_FILES.folder, 'unlisted-servers.json'),
    controlSocketPath: join(dataDir, RUNNER_FILES.folder, RUNNER_FILES.controlSocket),
    confirmationsPath: join(dataDir, RUNNER_FILES.folder, 'confirmations.json'),
    machineKeyPath: join(dataDir, RUNNER_FILES.folder, 'machine.key'),
    machineSettingsPath: join(dataDir, RUNNER_FILES.folder, 'settings.json'),
    localApiUrl: `http://${LOCAL_HOST}:${resolvePort()}`,
    platform: process.platform,
    serviceApiDir: serviceApiDirOf(__dirname),
    applicationPaths: applicationPathsOf(process.execPath, process.env.APPIMAGE),
    version: packageVersionOf(__dirname),
    environment: process.env,
  };
};

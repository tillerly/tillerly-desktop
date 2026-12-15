import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { RUNNER_FILES } from '../protocol/control/control.constants';
import { RUNNER_PACKAGE } from '../protocol/runners/runners.constants';
import { LOCAL_HOST } from './config.constants';
import { runnerPackageSchema } from './config.validators';
import { editionOf, resolveDataDir, resolvePort } from './environment';
import type { RunnerConfig, RunnerHost } from './config.interface';

// The Runner's configuration, read from its environment and its install: its folders and files
// under the data directory, the local API's URL, its package's version, the checkout's API it
// serves, and the host its service is installed for.
//
// Where a Runner whose data directory is this one keeps its credentials: its own (RunnerConfig), or
// the one its service records.
export const credentialsPathOf = (dataDir: string): string =>
  join(dataDir, RUNNER_FILES.folder, RUNNER_FILES.credentials);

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
    version: packageVersionOf(__dirname),
    environment: process.env,
  };
};

// The Runner's real path, not the link npm put on the PATH: a service started from it keeps working
// whatever the PATH of its login holds.
export const loadRunnerHost = (): RunnerHost => ({
  platform: process.platform,
  homeDir: homedir(),
  uid: userInfo().uid,
  user: userInfo().username,
  node: process.execPath,
  script: realpathSync(process.argv[1] ?? '.'),
  environment: process.env,
});

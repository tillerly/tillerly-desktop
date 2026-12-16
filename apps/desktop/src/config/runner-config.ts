import { existsSync, readFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { RUNNER_FILES } from '@tillerly/runner/protocol/control/control.constants';
import { DESKTOP_PACKAGE } from './config.constants';
import { runnerPackageSchema } from './config.validators';
import { editionOf, resolveDataDir } from './environment';
import type { RunnerConfig, RunnerHost } from './config.interface';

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

// The version of Tillerly Desktop (D117): the first package.json above a folder that is the
// desktop's own — from its sources, its build or its bundle in the application alike.
export const packageVersionOf = (from: string): string => {
  const { root } = parse(from);
  for (let dir = from; dir !== root; dir = dirname(dir)) {
    const file = join(dir, 'package.json');
    const found =
      existsSync(file) && runnerPackageSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
    if (found && found.name === DESKTOP_PACKAGE) {
      return found.version;
    }
  }
  throw new Error(`No package.json of ${DESKTOP_PACKAGE} above ${from}`);
};

export const loadRunnerConfig = (): RunnerConfig => {
  const dataDir = resolveDataDir();
  return {
    edition: editionOf(__dirname),
    dataDir,
    uid: userInfo().uid,
    credentialsPath: credentialsPathOf(dataDir),
    controlSocketPath: join(dataDir, RUNNER_FILES.folder, RUNNER_FILES.controlSocket),
    platform: process.platform,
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
  // Bundled, this code is in the bundles' desktop/ folder (D200): the folder of the bundles is its parent.
  bundleDir: join(__dirname, '..'),
  environment: process.env,
});

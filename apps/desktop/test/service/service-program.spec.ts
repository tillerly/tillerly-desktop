import { describe, expect, test } from 'vitest';
import type { RunnerHost } from '../../src/config/config.interface';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ServiceEnvironmentUtils } from '../../src/service/utils/service-environment.utils';
import { ServiceInstallUtils } from '../../src/service/utils/service-install.utils';
import { ServiceProgramUtils } from '../../src/service/utils/service-program.utils';
import { RUNNER_SERVICES } from '../../src/service/service.constants';

// The program the service runs once Tillerly Desktop writes it (D200): on macOS — and wherever the
// application runs from its folder of bundles, the repository's included — its own binary as Node on
// the Runner of its bundles; on Linux the AppImage itself, whose main process starts the Runner as
// Node — a path inside the AppImage changes at each of its starts.

// The ways the application runs, by where it was started from.
type Runtime = 'repository' | 'macApplication' | 'appImage';

const MAC_BINARY = '/Applications/Tillerly.app/Contents/MacOS/Tillerly';
const MAC_BUNDLE = '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle';
const MAC_SCRIPT = `${MAC_BUNDLE}/runner/main.js`;
const REPOSITORY_BINARY = '/acme/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron';
const REPOSITORY_BUNDLE = '/acme/apps/desktop/bundle';
const APPIMAGE = '/home/bea/Applications/Tillerly-0.6.0.AppImage';
const MOUNTED_BINARY = '/tmp/.mount_TillerXyZ/tillerly';
const MOUNTED_BUNDLE = '/tmp/.mount_TillerXyZ/resources/app.asar/bundle';
const PATH = '/usr/local/bin:/usr/bin:/bin';

const HOSTS: Record<Runtime, RunnerHost> = {
  repository: {
    platform: 'darwin',
    homeDir: '/Users/bea',
    uid: 501,
    user: 'bea',
    node: REPOSITORY_BINARY,
    bundleDir: REPOSITORY_BUNDLE,
    environment: { PATH, LANG: 'en_GB.UTF-8' },
  },
  macApplication: {
    platform: 'darwin',
    homeDir: '/Users/bea',
    uid: 501,
    user: 'bea',
    node: MAC_BINARY,
    bundleDir: MAC_BUNDLE,
    environment: { PATH, LANG: 'en_GB.UTF-8', ELECTRON_RUN_AS_NODE: '1' },
  },
  appImage: {
    platform: 'linux',
    homeDir: '/home/bea',
    uid: 1000,
    user: 'bea',
    node: MOUNTED_BINARY,
    bundleDir: MOUNTED_BUNDLE,
    environment: { PATH, LANG: 'en_GB.UTF-8', ELECTRON_RUN_AS_NODE: '1', APPIMAGE },
  },
};

const programs = new ServiceProgramUtils(new OptionalUtils(), RUNNER_SERVICES.development);
const installs = new ServiceInstallUtils(programs);
const environments = new ServiceEnvironmentUtils(programs);

describe('The program the service runs', () => {
  test("Given the application started from the repository with no Electron's variable, when its service is written, then it runs that binary on the Runner of its bundles with --service, and records no Electron's variable", () => {
    const unit = installs.unitOf(HOSTS.repository, '/Users/bea/.tillerly', []);

    expect(unit.program).toEqual([
      REPOSITORY_BINARY,
      `${REPOSITORY_BUNDLE}/runner/main.js`,
      '--service',
    ]);
    expect(unit.environment).toEqual({
      PATH,
      LANG: 'en_GB.UTF-8',
      TILLERLY_DATA_DIR: '/Users/bea/.tillerly',
    });
  });

  test("Given Tillerly Desktop on macOS, when its service is written, then it runs the application's own binary as Node on the Runner of its bundles", () => {
    const unit = installs.unitOf(HOSTS.macApplication, '/Users/bea/.tillerly', []);

    expect(unit.program).toEqual([MAC_BINARY, MAC_SCRIPT, '--service']);
    expect(unit.environment).toEqual({
      PATH,
      LANG: 'en_GB.UTF-8',
      ELECTRON_RUN_AS_NODE: '1',
      TILLERLY_DATA_DIR: '/Users/bea/.tillerly',
    });
  });

  test('Given Tillerly Desktop as an AppImage, when its service is written, then it runs the AppImage itself with --runner-service, never a path inside its mount, and never as Node', () => {
    const unit = installs.unitOf(HOSTS.appImage, '/home/bea/.tillerly', []);

    expect(unit.program).toEqual([APPIMAGE, '--runner-service', '--ozone-platform=headless']);
    expect(unit.program.join(' ')).not.toContain('.mount_');
    expect(unit.environment).toEqual({
      PATH,
      LANG: 'en_GB.UTF-8',
      TILLERLY_DATA_DIR: '/home/bea/.tillerly',
    });
  });

  test('Given a service written by the application on macOS, when service env writes it again from an AppImage, then the program and the runtime follow the AppImage and Electron’s variable is dropped', () => {
    const recorded = { PATH, ELECTRON_RUN_AS_NODE: '1', TILLERLY_DATA_DIR: '/home/bea/.tillerly' };

    const unit = environments.unitOf(HOSTS.appImage, recorded, [], []);

    expect(unit.program).toEqual([APPIMAGE, '--runner-service', '--ozone-platform=headless']);
    expect(unit.environment).toEqual({ PATH, TILLERLY_DATA_DIR: '/home/bea/.tillerly' });
  });

  test("Given a service recorded before the application moved, when service env writes it again, then it runs the binary the application has now, Electron's variable kept", () => {
    const recorded = { PATH, TILLERLY_DATA_DIR: '/Users/bea/.tillerly' };

    const unit = environments.unitOf(HOSTS.macApplication, recorded, [], []);

    expect(unit.program).toEqual([MAC_BINARY, MAC_SCRIPT, '--service']);
    expect(unit.environment).toEqual({
      PATH,
      TILLERLY_DATA_DIR: '/Users/bea/.tillerly',
      ELECTRON_RUN_AS_NODE: '1',
    });
  });

  test('Given service env asked to set or unset Electron’s variable, when it is read, then it is refused as one of the service’s own', () => {
    const facts = environments.factsOf(HOSTS.macApplication, ['ELECTRON_RUN_AS_NODE'], []);

    expect(facts.reserved).toEqual(['ELECTRON_RUN_AS_NODE']);
  });
});

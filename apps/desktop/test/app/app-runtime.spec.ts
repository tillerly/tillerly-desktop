import { describe, expect, test } from 'vitest';
import type { AppStartFacts } from '../../src/app/runner-app.interface';
import { AppRuntimeUtils } from '../../src/app/utils/app-runtime.utils';
import { API_SERVICE, RUNNER_SERVICES } from '../../src/service/service.constants';

// What runs the Runner and the services, as the application's main process sees it at its start
// (D200): its own binary as Node on the scripts of its folder of bundles — installed or started from
// the repository alike.

// How the application was started.
type Start = 'fromTheRepository' | 'installedOnMac' | 'appImageService';

const STARTS: Record<Start, AppStartFacts> = {
  fromTheRepository: {
    execPath: '/acme/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
    bundleDir: '/acme/apps/desktop/bundle',
    environment: { PATH: '/Users/bea/.nvm/versions/node/v22.12.0/bin:/usr/bin' },
  },
  installedOnMac: {
    execPath: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
    bundleDir: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle',
    environment: { PATH: '/usr/bin:/bin' },
  },
  appImageService: {
    execPath: '/tmp/.mount_TillerXyZ/tillerly',
    bundleDir: '/tmp/.mount_TillerXyZ/resources/app.asar/bundle',
    environment: {
      PATH: '/usr/bin:/bin',
      TILLERLY_DATA_DIR: '/home/bea/.tillerly',
      APPIMAGE: '/home/bea/Applications/Tillerly.AppImage',
      UNSET: undefined,
    },
  },
};

const runtimes = new AppRuntimeUtils();

describe('The Runner the application drives', () => {
  test('Given the application started from the repository, when it reads its Runner, then it is its own binary on the Runner of its bundles, whatever the environment names', () => {
    expect(runtimes.runnerOf(STARTS.fromTheRepository)).toEqual({
      node: '/acme/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
      script: '/acme/apps/desktop/bundle/runner/main.js',
    });
  });

  test('Given Tillerly Desktop installed, when it reads its Runner, then it is its own binary on the Runner of its bundles, whatever the environment names', () => {
    expect(runtimes.runnerOf(STARTS.installedOnMac)).toEqual({
      node: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
      script: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle/runner/main.js',
    });
  });

  test('Given the AppImage started by its service, when it runs the Runner, then it runs its own binary as Node on the Runner of its bundles with --service, in the service’s variables', () => {
    expect(runtimes.serviceChildOf(STARTS.appImageService, RUNNER_SERVICES.application)).toEqual({
      file: '/tmp/.mount_TillerXyZ/tillerly',
      args: ['/tmp/.mount_TillerXyZ/resources/app.asar/bundle/runner/main.js', '--service'],
      env: {
        PATH: '/usr/bin:/bin',
        TILLERLY_DATA_DIR: '/home/bea/.tillerly',
        APPIMAGE: '/home/bea/Applications/Tillerly.AppImage',
        ELECTRON_RUN_AS_NODE: '1',
      },
    });
  });

  test("Given the AppImage started by the API's service (--api-service), when it runs it, then it runs its own binary as Node on the API's supervisor of its bundles, given nothing after it", () => {
    expect(runtimes.serviceChildOf(STARTS.appImageService, API_SERVICE)).toMatchObject({
      file: '/tmp/.mount_TillerXyZ/tillerly',
      args: ['/tmp/.mount_TillerXyZ/resources/app.asar/bundle/desktop/api-service.js'],
    });
  });
});

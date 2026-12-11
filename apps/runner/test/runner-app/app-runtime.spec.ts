import { describe, expect, test } from 'vitest';
import type { AppStartFacts } from '../../src/runner-app/runner-app.interface';
import { AppRuntimeUtils } from '../../src/runner-app/utils/app-runtime.utils';
import { API_SERVICE, RUNNER_SERVICES } from '../../src/service/service.constants';

// The Runner the application drives: the one tillerly-runner app names, or, installed,
// its own binary as Node on the Runner of its asar.

// How the application was started.
type Start = 'byTheCommand' | 'installedOnMac' | 'appImageService';

const STARTS: Record<Start, AppStartFacts> = {
  byTheCommand: {
    packaged: false,
    execPath: '/acme/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
    resourcesPath: '/acme/node_modules/electron/dist/Electron.app/Contents/Resources',
    environment: {
      TILLERLY_RUNNER_NODE: '/Users/bea/.nvm/versions/node/v22.12.0/bin/node',
      TILLERLY_RUNNER_SCRIPT: '/acme/apps/runner/bundle/main.js',
    },
  },
  installedOnMac: {
    packaged: true,
    execPath: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
    resourcesPath: '/Applications/Tillerly.app/Contents/Resources',
    environment: { TILLERLY_RUNNER_NODE: '/somewhere/else/node' },
  },
  appImageService: {
    packaged: true,
    execPath: '/tmp/.mount_TillerXyZ/tillerly',
    resourcesPath: '/tmp/.mount_TillerXyZ/resources',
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
  test('Given the application started by tillerly-runner app, when it reads its Runner, then it is the Node and the path the command gave', () => {
    expect(runtimes.runnerOf(STARTS.byTheCommand)).toEqual({
      node: '/Users/bea/.nvm/versions/node/v22.12.0/bin/node',
      script: '/acme/apps/runner/bundle/main.js',
    });
  });

  test('Given Tillerly Desktop installed, when it reads its Runner, then it is its own binary on its asar’s Runner, whatever the environment names', () => {
    expect(runtimes.runnerOf(STARTS.installedOnMac)).toEqual({
      node: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
      script: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle/main.js',
    });
  });

  test('Given the AppImage started by its service, when it runs the Runner, then it runs its own binary as Node on the asar’s Runner with --service, in the service’s variables', () => {
    expect(
      runtimes.serviceChildOf(STARTS.appImageService, RUNNER_SERVICES.application.arguments),
    ).toEqual({
      file: '/tmp/.mount_TillerXyZ/tillerly',
      args: ['/tmp/.mount_TillerXyZ/resources/app.asar/bundle/main.js', '--service'],
      env: {
        PATH: '/usr/bin:/bin',
        TILLERLY_DATA_DIR: '/home/bea/.tillerly',
        APPIMAGE: '/home/bea/Applications/Tillerly.AppImage',
        ELECTRON_RUN_AS_NODE: '1',
      },
    });
  });

  test("Given the AppImage started by the API's service (--api-service), when it runs it, then it runs its own binary as Node on the asar's Runner with api --service", () => {
    expect(runtimes.serviceChildOf(STARTS.appImageService, API_SERVICE.arguments)).toMatchObject({
      file: '/tmp/.mount_TillerXyZ/tillerly',
      args: ['/tmp/.mount_TillerXyZ/resources/app.asar/bundle/main.js', 'api', '--service'],
    });
  });
});

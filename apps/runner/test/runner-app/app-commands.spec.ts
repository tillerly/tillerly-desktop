import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { AppCommandsService } from '../../src/runner-app/commands/app-commands.service';
import { AppLauncher } from '../../src/runner-app/commands/app-launcher.port';
import { LoginItemsRegistry } from '../../src/runner-app/login/login-items.registry';
import { RunnerAppNotBundled } from '../../src/runner-app/runner-app.errors';
import { AppBundleUtils } from '../../src/runner-app/utils/app-bundle.utils';
import { hostOf } from '../service/service-host';
import { LoginItemsInMemory } from './app-fakes';

// tillerly-runner app and app uninstall (D157): Electron started with the Runner it drives, or the
// app removed from login.
class LauncherInMemory extends AppLauncher {
  launched: { args: readonly string[]; environment: NodeJS.ProcessEnv; log: string } | null = null;

  launch(
    _entry: string,
    args: readonly string[],
    environment: NodeJS.ProcessEnv,
    log: string,
  ): Promise<void> {
    this.launched = { args, environment, log };
    return Promise.resolve();
  }
}

// The bundle as the test wants it: there, or not.
class BundleThere extends AppBundleUtils {
  override refusalOf(): null {
    return null;
  }
}

const commandsWith = (launcher: AppLauncher, bundle: AppBundleUtils) =>
  new AppCommandsService(
    launcher,
    bundle,
    new LoginItemsRegistry([new LoginItemsInMemory()]),
    new OptionalUtils(),
    hostOf({
      platform: process.platform,
      environment: { PATH: '/usr/bin', ELECTRON_RUN_AS_NODE: '1', HOME: '/Users/bea' },
    }),
    { dataDir: '/Users/bea/.tillerly' } as RunnerConfig,
  );

describe('tillerly-runner app (D157)', () => {
  test('Given the Runner’s bundle, when the app is started with --url, then Electron is given the Runner’s Node and path, the control plane, its log — and never ELECTRON_RUN_AS_NODE, which would run it as Node', async () => {
    const launcher = new LauncherInMemory();

    const lines = await commandsWith(launcher, new BundleThere()).run({
      positionals: ['app'],
      url: 'https://tillerly.acme.example',
      login: false,
    });

    expect(launcher.launched?.args).toEqual(['--url', 'https://tillerly.acme.example']);
    expect(launcher.launched?.environment).toMatchObject({
      PATH: '/usr/bin',
      TILLERLY_RUNNER_NODE: '/Users/bea/.nvm/versions/node/v22.12.0/bin/node',
      TILLERLY_RUNNER_SCRIPT:
        '/Users/bea/.nvm/versions/node/v22.12.0/lib/node_modules/@tillerly/runner/dist/runner/main.js',
    });
    expect(launcher.launched?.environment).not.toHaveProperty('ELECTRON_RUN_AS_NODE');
    expect(launcher.launched?.log).toBe('/Users/bea/.tillerly/runner/app.log');
    expect(lines[0]).toMatch(/^The Runner app started/);
  });

  test('Given a Runner run from its compiled sources, when the app is started, then it is refused: the app is the bundle’s', async () => {
    await expect(
      commandsWith(new LauncherInMemory(), new AppBundleUtils()).run({
        positionals: ['app'],
        login: false,
      }),
    ).rejects.toThrow(RunnerAppNotBundled);
  });

  test('Given no login agent written, when the app is uninstalled, then it says there was nothing, and that the Runner is kept', async () => {
    expect(
      await commandsWith(new LauncherInMemory(), new BundleThere()).run({
        positionals: ['app', 'uninstall'],
        login: false,
      }),
    ).toEqual([
      'Nothing to remove: the Runner app was not registered at login.',
      'The Runner and its service are kept: quit the app from its menu if it runs.',
    ]);
  });
});

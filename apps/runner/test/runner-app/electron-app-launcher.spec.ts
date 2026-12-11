import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { ElectronAppLauncher } from '../../src/runner-app/commands/electron-app-launcher.adapter';

// Electron as tillerly-runner app starts it, on a folder of the test's that stands for
// Electron's own (ELECTRON_OVERRIDE_DIST_PATH, which Electron's package reads): no binary there, then a
// script in its place — never Electron itself, which needs a desktop.
const ENVIRONMENT = { PATH: process.env.PATH ?? '' };
const SAID_MS = 5_000;

describe('ElectronAppLauncher (D157)', () => {
  let folder = '';
  let log = '';

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'tillerly-launcher-'));
    log = join(folder, 'data', 'runner', 'app.log');
    vi.stubEnv('ELECTRON_OVERRIDE_DIST_PATH', join(folder, 'dist'));
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await rm(folder, { recursive: true, force: true });
  });

  test('Given no Electron binary where its package says, when the app is launched, then the launch is refused with what the system said, and the log is left closed', async () => {
    const launched = new ElectronAppLauncher().launch('main.js', [], ENVIRONMENT, log);

    await expect(launched).rejects.toThrow(/ENOENT/);
    // The log was opened, and can be removed: nothing holds it.
    await expect(readFile(log, 'utf8')).resolves.toBe('');
  });

  test('Given the binary there, when the app is launched with a control plane, then it is started on its own with the entry and the arguments, and what it says goes to the app’s log', async () => {
    const binary = await binaryPath();
    await mkdir(dirname(binary), { recursive: true });
    await writeFile(binary, '#!/bin/sh\necho "started with $*"\n');
    await chmod(binary, 0o755);

    await new ElectronAppLauncher().launch(
      'main.js',
      ['--url', 'https://tillerly.acme.example'],
      ENVIRONMENT,
      log,
    );

    await vi.waitFor(
      async () =>
        expect(await readFile(log, 'utf8')).toBe(
          'started with main.js --url https://tillerly.acme.example\n',
        ),
      { timeout: SAID_MS },
    );
  });

  // Where the launcher looked for the binary: what its refusal names.
  const binaryPath = async (): Promise<string> => {
    const refusal = await new ElectronAppLauncher().launch('main.js', [], ENVIRONMENT, log).then(
      () => '',
      (error: Error) => error.message,
    );
    return /spawn (.+) ENOENT/.exec(refusal)?.[1] ?? '';
  };
});

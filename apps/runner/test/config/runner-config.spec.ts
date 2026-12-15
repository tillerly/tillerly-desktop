import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { applicationPathsOf, serviceApiDirOf } from '../../src/config/runner-config';
// `serviceApiDirOf` (D113): the API of a checkout found from the Runner's build and from its
// sources, none for a Runner installed on its own — each case on a checkout made in a temporary
// folder, never this repository, so that they pass outside it too (D172).

let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-runner-config-'));
});

afterEach(() => rm(base, { recursive: true, force: true }));

// A checkout of the service in the test's folder: its API and its Runner, each a package.
const makeCheckout = async (): Promise<void> => {
  for (const app of ['api', 'runner']) {
    await mkdir(join(base, 'apps', app, 'dist'), { recursive: true });
    await writeFile(join(base, 'apps', app, 'package.json'), '{}');
  }
};

describe("serviceApiDirOf: the service's API beside the Runner (D113)", () => {
  test("Given the Runner running from a checkout of the service, when its config is read, then the checkout's API is named", async () => {
    // given
    await makeCheckout();

    // when
    const dir = serviceApiDirOf(join(base, 'apps', 'runner', 'dist'));

    // then
    expect(dir).toBe(join(base, 'apps', 'api'));
  });

  test('Given the Runner installed on its own, when its config is read, then no API is named', () => {
    expect(serviceApiDirOf(join(base, 'node_modules', '@tillerly', 'runner'))).toBeNull();
  });

  test("Given the Runner's sources in a checkout of the service, when the config is read from their folder, then the checkout's API is named", async () => {
    // given
    await makeCheckout();
    const sources = join(base, 'apps', 'runner', 'src', 'config');
    await mkdir(sources, { recursive: true });

    // when
    const dir = serviceApiDirOf(sources);

    // then
    expect(dir).toBe(join(base, 'apps', 'api'));
  });
});

// `applicationPathsOf` (D203): the application a Runner runs within, which no session reads — the
// outermost `.app` its binary is in, the AppImage that started it, nothing for Node itself.
describe('applicationPathsOf: the application no session reads (D203)', () => {
  test.each([
    [
      'Tillerly installed on macOS',
      '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
      undefined,
      ['/Applications/Tillerly.app'],
    ],
    [
      'a helper of the bundle, the outermost .app named',
      '/Applications/Tillerly.app/Contents/Frameworks/Tillerly Helper.app/Contents/MacOS/Tillerly Helper',
      undefined,
      ['/Applications/Tillerly.app'],
    ],
    [
      "Electron's in a checkout",
      '/repo/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron',
      undefined,
      ['/repo/node_modules/electron/dist/Electron.app'],
    ],
    [
      'the AppImage on Linux',
      '/tmp/.mount_TillerXyz/tillerly',
      '/home/dev/Applications/Tillerly.AppImage',
      ['/home/dev/Applications/Tillerly.AppImage'],
    ],
    ['Node itself', '/usr/local/bin/node', undefined, []],
    ['Node with an empty APPIMAGE', '/usr/local/bin/node', '', []],
  ] as const)(
    'Given %s, when its paths are read, then they are those',
    (_case, execPath, appImage, paths) => {
      expect(applicationPathsOf(execPath, appImage)).toEqual(paths);
    },
  );
});

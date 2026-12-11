import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { AppImageLoginItems } from '../../src/runner-app/login/appimage-login-items.adapter';
import { ElectronLoginItems } from '../../src/runner-app/login/electron-login-items.adapter';
import { LoginItemsRegistry } from '../../src/runner-app/login/login-items.registry';
import type { LoginProgram } from '../../src/runner-app/runner-app.interface';
import { AppWordsUtils } from '../../src/runner-app/utils/app-words.utils';
import { LoginFilesUtils } from '../../src/runner-app/utils/login-files.utils';
import { DesktopInMemory, LoginItemsInMemory } from './app-fakes';

// Tillerly Desktop installed, at its person's login and in its applications' menu: Electron's
// login item on macOS; on Linux the AppImage's own entries, which run the AppImage where it is now and
// take tillerly:// links. The files are written into a home folder of the test's.

const files = new LoginFilesUtils(new AppWordsUtils(new OptionalUtils()));
const APPIMAGE = '/home/bea/Applications/Tillerly "0.6".AppImage';
const PROGRAM: LoginProgram = {
  node: '/tmp/.mount_TillerXyZ/tillerly',
  script: '/tmp/.mount_TillerXyZ/resources/app.asar/bundle/main.js',
  environment: { PATH: '/usr/bin:/bin' },
  assetsDir: resolve(__dirname, '../../assets'),
};

describe('The AppImage’s desktop entries', () => {
  test('Given the autostart entry, when it is written, then it runs the AppImage itself with --login, quoted, and shows in no menu', () => {
    const entry = files.appImageEntry(APPIMAGE, { args: ['--login'], autostart: true });

    expect(entry).toContain(
      'Exec="/home/bea/Applications/Tillerly \\\\"0.6\\\\".AppImage" --login',
    );
    expect(entry).toContain('Name=Tillerly');
    expect(entry).toContain('Icon=tillerly');
    expect(entry).toContain('NoDisplay=true');
    expect(entry).not.toContain('MimeType');
    expect(entry).not.toContain('.mount_');
  });

  test('Given the menu’s entry, when it is written, then it runs the AppImage with the link it is opened with, and takes tillerly:// links', () => {
    const entry = files.appImageEntry(APPIMAGE, { args: ['%u'], autostart: false });

    expect(entry).toMatch(/^Exec=".+AppImage" %u$/m);
    expect(entry).toContain('MimeType=x-scheme-handler/tillerly;');
    expect(entry).toContain('Categories=Development;');
  });
});

describe('Electron’s login item on macOS', () => {
  test('Given Tillerly Desktop installed on macOS, when its login items are written, then Electron opens it at login, and removed, no longer', async () => {
    const desktop = new DesktopInMemory();
    const items = new ElectronLoginItems(desktop);

    await items.write(PROGRAM);
    expect(desktop.openedAtLogin).toBe(true);

    expect(await items.remove()).toEqual([]);
    expect(desktop.openedAtLogin).toBe(false);
  });
});

describe('The AppImage’s entries on Linux', () => {
  let home = '';
  let homeBefore: string | undefined;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'tillerly-home-'));
    homeBefore = process.env.HOME;
    process.env.HOME = home;
  });

  afterEach(async () => {
    process.env.HOME = homeBefore;
    await rm(home, { recursive: true, force: true });
  });

  test('Given Tillerly Desktop as an AppImage, when its login items are written, then the autostart entry, the menu’s entry and the icon are in the home, and it is made the links’ handler', async () => {
    const desktop = new DesktopInMemory();
    const items = new AppImageLoginItems(files, desktop, { APPIMAGE });

    await items.write(PROGRAM);

    const autostart = await readFile(join(home, '.config/autostart/tillerly.desktop'), 'utf8');
    const launcher = await readFile(
      join(home, '.local/share/applications/tillerly.desktop'),
      'utf8',
    );
    expect(autostart).toContain('--login');
    expect(launcher).toContain('MimeType=x-scheme-handler/tillerly;');
    expect(
      (await stat(join(home, '.local/share/icons/hicolor/512x512/apps/tillerly.png'))).isFile(),
    ).toBe(true);
    expect(desktop.linksHandled).toBe(true);
  });
});

describe('Which login items the application writes', () => {
  test('Given the application started by tillerly-runner app or installed, when its login items are asked for, then each gets its own', () => {
    const byTheCommand = new LoginItemsInMemory(false);
    const installed = new LoginItemsInMemory(true);
    const registry = new LoginItemsRegistry([byTheCommand, installed]);

    expect(registry.of(process.platform, false)).toBe(byTheCommand);
    expect(registry.of(process.platform, true)).toBe(installed);
  });
});

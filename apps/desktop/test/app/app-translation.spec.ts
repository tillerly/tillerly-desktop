import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { AppTranslationService } from '../../src/app/app-translation.service';
import { APPLE_SILICON_RELEASES_URL } from '../../src/app/runner-app.constants';
import type { AppOptions } from '../../src/app/runner-app.types';
import type { Question } from '../../src/app/runner-app.interface';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { DesktopInMemory } from './app-fakes';

// The Intel build started on Apple silicon (D233): a system's dialog at the start offers the Apple
// silicon version; Download opens the feed's latest release, Not now keeps this one, and the start
// goes on whatever the dialog does.

const optionsOf = (translated: boolean): AppOptions => ({
  url: null,
  login: false,
  packaged: true,
  node: '/Applications/Tillerly.app/Contents/MacOS/Tillerly',
  bundleDir: '/Applications/Tillerly.app/Contents/Resources/app.asar/bundle',
  testRunner: null,
  updateFeed: null,
  repairAfterMs: null,
  translated,
  dashboardServer: null,
  link: null,
});

// The desktop whose dialog fails, as one with no window to show it on.
class DesktopFailingToAsk extends DesktopInMemory {
  override ask(question: Question): Promise<boolean> {
    this.asked.push(question);
    return Promise.reject(new Error('No dialog could be shown'));
  }
}

let desktop: DesktopInMemory;

const serviceOf = (options: AppOptions): AppTranslationService =>
  new AppTranslationService(
    desktop,
    new AppWordsUtils(new OptionalUtils()),
    new ErrorUtils(),
    options,
  );

const startedWith = (options: AppOptions): void => {
  serviceOf(options).onApplicationBootstrap();
};

beforeEach(() => {
  desktop = new DesktopInMemory();
});

describe('Tillerly Desktop’s Intel build on Apple silicon (D233)', () => {
  test('Given the Intel build running translated, when it starts, then the system’s dialog says so and offers the Apple silicon version; Download opens the latest release in the browser', async () => {
    desktop.answer = true;

    startedWith(optionsOf(true));

    await vi.waitFor(() => expect(desktop.opened).toEqual([APPLE_SILICON_RELEASES_URL]));
    expect(desktop.asked).toEqual([
      {
        title: 'This Tillerly is made for Intel Macs',
        detail:
          'Your Mac has Apple silicon, so Tillerly runs translated and its window is slow. Download the Apple silicon version (the file ending in arm64.dmg) and install it in place of this one.',
        confirm: 'Download',
        cancel: 'Not now',
      },
    ]);
    expect(APPLE_SILICON_RELEASES_URL).toBe(
      'https://github.com/tillerly/tillerly-desktop/releases/latest',
    );
  });

  test('Given the Intel build running translated, when the person answers Not now, then nothing opens', async () => {
    desktop.answer = false;

    await serviceOf(optionsOf(true)).offer();

    expect(desktop.asked).toHaveLength(1);
    expect(desktop.opened).toEqual([]);
  });

  test('Given the build of the Mac’s own architecture, when it starts, then nothing is asked', () => {
    startedWith(optionsOf(false));

    expect(desktop.asked).toEqual([]);
    expect(desktop.opened).toEqual([]);
  });

  test('Given a dialog the system does not show, when the Intel build starts, then the start goes on and nothing opens', async () => {
    desktop = new DesktopFailingToAsk();

    expect(() => startedWith(optionsOf(true))).not.toThrow();

    await vi.waitFor(() => expect(desktop.asked).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(desktop.opened).toEqual([]);
  });
});

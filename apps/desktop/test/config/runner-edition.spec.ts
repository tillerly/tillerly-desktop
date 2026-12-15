import { describe, expect, test } from 'vitest';
import { dataDirOf, editionOf } from '../../src/config/environment';
import { RUNNER_SERVICES } from '../../src/service/service.constants';

// Where the Runner keeps its files, by the edition it runs in: development's ~/.tillerly, the
// application's own folder — so that one installation and npm run dev run at once —, and the labels
// of the services each writes.

describe("The Runner's edition and its folder", () => {
  test('Given the Runner inside an application’s archive, when its edition is read, then it is the application’s; anywhere else, development’s', () => {
    expect(editionOf('/Applications/Tillerly.app/Contents/Resources/app.asar/bundle')).toBe(
      'application',
    );
    expect(editionOf('/tmp/.mount_TillerXyZ/resources/app.asar/bundle')).toBe('application');
    expect(editionOf('/Users/bea/acme/tillerly/apps/runner/dist/config')).toBe('development');
    expect(editionOf('/Users/bea/app.asarx/bundle')).toBe('development');
  });

  test.each([
    ['development on macOS', 'development', 'darwin', {}, '/Users/bea/.tillerly'],
    [
      'the application on macOS',
      'application',
      'darwin',
      {},
      '/Users/bea/Library/Application Support/Tillerly',
    ],
    ['the application on Linux', 'application', 'linux', {}, '/Users/bea/.local/share/tillerly'],
    [
      'the application on Linux with XDG_DATA_HOME',
      'application',
      'linux',
      { XDG_DATA_HOME: '/data/bea' },
      '/data/bea/tillerly',
    ],
    [
      'TILLERLY_DATA_DIR, whatever the edition',
      'application',
      'darwin',
      { TILLERLY_DATA_DIR: '/e2e/data' },
      '/e2e/data',
    ],
  ] as const)(
    'Given %s, when the data directory is read, then it is its folder',
    (_case, edition, platform, environment, folder) => {
      expect(dataDirOf({ edition, platform, homeDir: '/Users/bea', environment })).toBe(folder);
    },
  );

  test("Given each edition's Runner, when its service is named, then the application's has labels of its own, apart from development's, and no former name to retire", () => {
    expect(RUNNER_SERVICES.development).toMatchObject({
      label: 'tillerly.runner',
      unit: 'tillerly-runner.service',
      former: { label: 'ai-triage-workflow.runner', unit: 'ai-triage-runner.service' },
    });
    expect(RUNNER_SERVICES.application).toMatchObject({
      label: 'app.tillerly.desktop.runner',
      unit: 'tillerly-desktop-runner.service',
      former: null,
    });
  });
});

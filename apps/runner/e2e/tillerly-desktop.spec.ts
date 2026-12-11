import { expect, test } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { DASHBOARD_ORIGIN, FEED_LATEST, PAIRED_MS } from './e2e.constants';
import {
  cookiesOf,
  dashboardOf,
  launchApp,
  removeHome,
  signInHere,
  stopFakeService,
  thisMachineOf,
} from './support/app';
import type { RunningFake, Started } from './support/e2e.interface';
import { requireDesktop, startFake } from './support/fake-control-plane';
import { startFeed } from './support/update-feed';

// Tillerly Desktop, driven through Electron as a person would, against the fake control plane:
// the dashboard in its window, the sign-in of the fake's example person, the machine paired by
// itself, a newer version offered at the top of the dashboard, and the screen of a version the control
// plane no longer supports. Its home and data folder are the test's, its Runner the fake one
// (support/fake-runner.mts), its keychain Electron's mock: nothing of the machine's own is touched.

const homeOfTest = (): string => mkdtempSync(join(tmpdir(), 'tl-desktop-'));

const started = async (fake: RunningFake): Promise<Started> => {
  const feed = await startFeed();
  const home = homeOfTest();
  const app = await launchApp(home, fake.url, feed.url);
  return { app, fake, feed, home };
};

const stopped = async (run: Started): Promise<void> => {
  await run.app.close();
  stopFakeService(run.home);
  removeHome(run.home);
  await run.feed.stop();
  run.fake.stop();
};

test.describe('Tillerly Desktop on the fake control plane', () => {
  test('Given a machine never paired, when the example person signs in in the window, then no cookie is set, the application pairs this machine by itself — no code typed —, and This machine says it is online', async () => {
    const run = await started(await startFake());
    try {
      const dashboard = await dashboardOf(run.app);
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/sign-in`);
      await signInHere(dashboard, run.fake);

      // The desktop sign-in: no cookie, the token kept by the main process.
      expect(await cookiesOf(run.app)).toBe(0);
      expect(await dashboard.evaluate(() => document.cookie)).toBe('');

      // Signed in on a machine never paired: its Runner asks for a code, the application
      // approves it and starts its service.
      const machine = await thisMachineOf(run.app);
      await expect(machine.getByRole('status')).toContainText(`Online · ${hostname()}`, {
        timeout: PAIRED_MS,
      });
    } finally {
      await stopped(run);
    }
  });

  test('Given a newer version on the feed, when the example person has signed in, then the dashboard says it is available at its top, with Download and Later; Later hides it', async () => {
    const run = await started(await startFake());
    try {
      const dashboard = await dashboardOf(run.app);
      await signInHere(dashboard, run.fake);
      // The fake's example world has a session asking for permission: its dialog comes first, and the
      // person sets it aside for later.
      await dashboard.getByRole('alertdialog').getByRole('button', { name: 'Later' }).click();

      const banner = dashboard
        .getByRole('status')
        .filter({ hasText: `Tillerly ${FEED_LATEST} is available.` });
      await expect(banner).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Download' })).toBeVisible();
      await banner.getByRole('button', { name: 'Later' }).click();
      await expect(dashboard.getByText(`Tillerly ${FEED_LATEST} is available.`)).toHaveCount(0);
    } finally {
      await stopped(run);
    }
  });

  test('Given the fake control plane supporting Tillerly Desktop 99.0.0 or newer, when Tillerly Desktop opens, then its first request is refused 426 and the update screen takes the dashboard’s place — no sign-in page —, naming the version it is and the one it needs, with Update now (D173)', async () => {
    const fake = await startFake();
    await requireDesktop(fake, FEED_LATEST);
    const run = await started(fake);
    try {
      const dashboard = await dashboardOf(run.app);

      await expect(
        dashboard.getByRole('heading', { name: 'Update Tillerly to keep working' }),
      ).toBeVisible();
      await expect(
        dashboard.getByText(
          /^This version \(\d+\.\d+\.\d+\) is no longer supported\. Version 99\.0\.0 or newer is needed\.$/,
        ),
      ).toBeVisible();
      await expect(dashboard.getByRole('button', { name: 'Update now' })).toBeVisible();
      await expect(
        dashboard.getByText('Your sessions keep running on this machine until you update.'),
      ).toBeVisible();
      await expect(dashboard.getByRole('textbox', { name: 'Email' })).toHaveCount(0);
    } finally {
      await stopped(run);
    }
  });
});

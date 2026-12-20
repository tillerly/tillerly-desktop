import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { signIn } from './support/stack-api';

// The banner of a newer Tillerly Desktop at the top of the dashboard (D181), its words and
// its actions: the dashboard of the stack in a browser, the application's side of the bridge played by
// the test — window.tillerlyDesktop as dashboard-preload.ts gives it, the update told by the test and
// what the page asked kept — the whole bridge, as the dashboard reads every part of it in the application.
// The application's side itself is the Runner's tests' (AppUpdatesService) and This machine's line is
// runner-app.spec.ts's.

// What the page asked of the bridge, and how the test tells it an update.
interface PlayedBridge {
  asked: string[];
  tell: (update: { phase: string; version: string | null; percent: number | null }) => void;
}

const playTheBridge = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const listeners = new Set<(update: object) => void>();
    const played: PlayedBridge = {
      asked: [],
      tell: (update) => listeners.forEach((listener) => listener(update)),
    };
    const page = window as unknown as Record<string, object>;
    page.played = played;
    page.tillerlyDesktop = {
      onUpdate: (listener: (update: object) => void) => {
        listeners.add(listener);
        listener({ phase: 'available', version: '0.9.1', percent: null });
        return () => listeners.delete(listener);
      },
      downloadUpdate: () => played.asked.push('downloadUpdate'),
      restartToUpdate: () => played.asked.push('restartToUpdate'),
      // This machine's API: the stack's, ready — the start gate lets the pages through.
      onStart: (listener: (start: object) => void) => {
        listener({ phase: 'ready', failure: null, refusal: null, version: '0.9.0' });
        return () => undefined;
      },
      tryAgain: () => played.asked.push('tryAgain'),
      showCopy: () => played.asked.push('showCopy'),
      // The machine's side, whole as the preload gives it: told nothing here — This machine and the
      // sidebar's line in the application are runner-app.spec.ts's.
      onMachine: () => () => undefined,
      actOnMachine: (action: string) => played.asked.push(action),
      changeMachine: () => Promise.resolve(false),
      muteNotification: () => played.asked.push('muteNotification'),
      forgetConfirmation: () => played.asked.push('forgetConfirmation'),
    };
  });
};

const asked = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { played: PlayedBridge }).played.asked);

const tell = (
  page: Page,
  phase: string,
  version: string | null,
  percent: number | null,
): Promise<void> =>
  page.evaluate(
    ([told, at, share]) =>
      (window as unknown as { played: PlayedBridge }).played.tell({
        phase: told,
        version: at,
        percent: share,
      }),
    [phase, version, percent] as const,
  );

test.describe('The banner of a newer Tillerly Desktop', () => {
  test('Given Tillerly Desktop 0.9.1 available, when the member signs in, then the banner says so above the page; Download asks the application, the share downloaded is said, Restart to update asks it to install, and Later hides it until a newer version', async ({
    page,
  }) => {
    await playTheBridge(page);
    await signIn(page);

    const banner = page.getByRole('status').filter({ hasText: 'Tillerly 0.9.1 is available.' });
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Download' }).click();
    expect(await asked(page)).toEqual(['downloadUpdate']);

    await tell(page, 'downloading', '0.9.1', 58);
    await expect(page.getByText('Downloading Tillerly 0.9.1… 58%')).toBeVisible();

    await tell(page, 'ready', '0.9.1', 100);
    await expect(page.getByText('Tillerly 0.9.1 is ready.')).toBeVisible();
    await page.getByRole('button', { name: 'Restart to update' }).click();
    expect(await asked(page)).toEqual(['downloadUpdate', 'restartToUpdate']);

    await page.getByRole('button', { name: 'Later' }).click();
    await expect(page.getByText('Tillerly 0.9.1 is ready.')).toHaveCount(0);
    await tell(page, 'available', '0.9.2', null);
    await expect(page.getByText('Tillerly 0.9.2 is available.')).toBeVisible();
  });

  test('Given a download that fails, when the application tells it, then the banner says so and Try again asks the download again; and once nothing is newer, the banner goes', async ({
    page,
  }) => {
    await playTheBridge(page);
    await signIn(page);

    const banner = page.getByRole('status').filter({ hasText: 'Tillerly 0.9.1 is available.' });
    await banner.getByRole('button', { name: 'Download' }).click();
    await tell(page, 'downloading', '0.9.1', 12);
    await expect(page.getByText('Downloading Tillerly 0.9.1… 12%')).toBeVisible();

    await tell(page, 'failed', '0.9.1', null);
    const failed = page.getByRole('status').filter({ hasText: 'The download did not finish.' });
    await expect(failed).toBeVisible();
    const tryAgain = failed.getByRole('button', { name: 'Try again' });
    await expect(tryAgain).toBeVisible();
    await tryAgain.click();
    expect(await asked(page)).toEqual(['downloadUpdate', 'downloadUpdate']);

    await tell(page, 'none', null, null);
    await expect(page.getByText('The download did not finish.')).toHaveCount(0);
    await expect(page.getByText(/Tillerly .* is (available|ready)\./)).toHaveCount(0);
  });
});

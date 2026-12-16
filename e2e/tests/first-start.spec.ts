import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { forgetDeveloperRunner, seedDeveloperRunner } from './support/runners';
import { signIn } from './support/stack-api';

// The first start's checklist above the sections of Settings, driven in the browser: its place
// kept while it loads, how many steps are done, the Runner's row before and after a Runner is
// paired; and Page not found in the members' frame.

// How long the projects are held back, so that the checklist's place is seen before it arrives.
const PROJECTS_HELD_MS = 1_500;

// A step's row of the checklist, by its words.
const stepRow = (page: Page, words: string) =>
  page.getByRole('region', { name: 'Before the agents can work' }).getByRole('listitem').filter({
    hasText: words,
  });

// The pages of the main pane the design has not drawn: the first start's checklist above the
// sections of Settings, a row a step like the alerts', and Page not found in the members' frame.
test.describe('The first start and Page not found, in the main pane', () => {
  test.beforeEach(() => forgetDeveloperRunner());

  test.afterEach(() => forgetDeveloperRunner());

  test('Given no Runner paired, when the member opens a section of Settings, then the checklist says how many steps are done and its Runner row opens Settings › This machine; once a Runner is paired, its row is done, with nothing to open', async ({
    page,
  }) => {
    await signIn(page);
    // The projects read slowly: until they are, the checklist keeps its place, at its height.
    await page.route('**/api/projects', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, PROJECTS_HELD_MS));
      await route.continue();
    });
    await page.goto('/settings/harness');
    const kept = await page.waitForFunction(
      () => {
        const place = Array.from(document.querySelectorAll('[aria-hidden="true"]')).find(
          (element) => element.querySelectorAll('[data-slot="skeleton"]').length === 5,
        );
        return place?.getBoundingClientRect().height ?? 0;
      },
      null,
      { timeout: PROJECTS_HELD_MS },
    );
    const keptHeight = await kept.jsonValue();

    const checklist = page.getByRole('region', { name: 'Before the agents can work' });
    await expect(checklist.getByText(/^\d of 4 done$/)).toBeVisible();
    // Arrived, it takes the place kept for it: the section under it does not move.
    expect(
      Math.abs(((await checklist.boundingBox())?.height ?? 0) - keptHeight),
    ).toBeLessThanOrEqual(2);
    await page.unroute('**/api/projects');
    await stepRow(page, 'Set up your machine')
      .getByRole('link', { name: 'Open This machine' })
      .click();
    await expect(page).toHaveURL(/\/settings\/runner$/);

    await seedDeveloperRunner({ name: 'acme-laptop', version: '0.3.0', protocolVersion: 2 });
    await page.reload();
    const paired = stepRow(page, 'Your machine is set up');
    await expect(paired).toBeVisible();
    await expect(paired.getByRole('link')).toHaveCount(0);
    // The offline Runner's notice says where it starts — Tillerly Desktop on that machine —, with no
    // command to copy (D187).
    const offline = page
      .getByRole('alert')
      .filter({ hasText: 'Your queued sessions wait for acme-laptop.' });
    await expect(offline).toContainText('Open Tillerly Desktop there.');
    await expect(offline.locator('pre')).toHaveCount(0);
  });

  test('Given an address no page answers, when the member opens it, then Page not found says so with the address, in the frame, and leads to Work', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/nothing-here');

    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByText('/nothing-here')).toBeVisible();
    await page.getByRole('link', { name: 'Go to Work' }).click();
    await expect(page).toHaveURL(/\/work$/);
  });
});

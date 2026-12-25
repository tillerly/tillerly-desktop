import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { expect, test } from './support/answers';
import { forgetDeveloperRunner, seedDeveloperRunner } from './support/runners';
import { signIn, StackApi } from './support/stack-api';
import { seedTriage } from './support/triage';

// The frame around the pages, driven in the browser: the sidebar collapsed to its icons, where the
// page open's entry opens its list in a menu (D218); the banners, the first start's checklist and a
// section of Settings scrolling as one column, at a small window and a common one (D218); and the
// machine's line in a browser, in the connection's words (CONTEXT.md, Machine). A session's page
// lights the entry its work belongs to, whose menu, collapsed, lists the sessions beside it (D218).

// A repository no other spec imports: the triage of the session's page is on its project.
const SESSION_REPOSITORY = 'acme/service-38';

// The main pane, which scrolls the banners, the checklist and the page as one column.
const mainPane = (page: Page) => page.locator('main > div.overflow-y-auto');

const checklistOf = (page: Page) =>
  page.getByRole('region', { name: 'Before the agents can work' });

// The sections of Settings a member of a team reaches, each by its page's heading.
const SECTIONS = [
  ['/settings/projects', 'Projects'],
  ['/settings/connectors', 'Connectors'],
  ['/settings/runner', 'This machine'],
  ['/settings/worktrees', 'Worktrees'],
  ['/settings/harness', 'Harness'],
] as const;

// The header of a page, 52 px: what is left of the window above a section scrolled to its top.
const PAGE_HEADER_PX = 52;

// Scrolled past, the checklist leaves only its bottom border at the pane's top edge: what is in view
// of it is under this share.
const OUT_OF_VIEW = { ratio: 0.05 };

test.describe('The sidebar collapsed to its icons (D218)', () => {
  test('Given a section of Settings open, when the member collapses the sidebar and opens Settings’ entry, then a menu on its right lists the sections, the one open marked; Escape closes it on its entry; a section chosen from it opens; another entry goes to its page in one click', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/settings/connectors');
    await expect(page.getByRole('heading', { level: 1, name: 'Connectors' })).toBeVisible();
    // Open, the sidebar lists the sections itself.
    const entry = page.getByRole('button', { name: 'Settings list' });
    await expect(entry).toHaveCount(0);

    await page.keyboard.press('ControlOrMeta+b');
    await expect(page.getByRole('navigation', { name: 'Settings' })).toBeHidden();
    await entry.click();
    const menu = page.getByRole('menu', { name: 'Settings list' });
    await expect(menu.getByRole('menuitem', { name: /^Connectors/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(entry).toBeFocused();

    // From the keyboard, as from the pointer.
    await page.keyboard.press('Enter');
    await menu.getByRole('menuitem', { name: /^Projects/ }).click();
    // Projects, opened on its first project once its list is read (FirstProjectRedirect): the section,
    // with its project or before it.
    await expect(page).toHaveURL(/\/settings\/projects(\/[^/?]+)?$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();

    await page.getByRole('link', { name: 'Outcomes', exact: true }).click();
    await expect(page).toHaveURL(/\/outcomes$/);
    await expect(page.getByRole('button', { name: 'Outcomes list' })).toHaveCount(0);
  });

  test('Given Triage open and the sidebar collapsed, when the member opens Triage’s entry, then its menu offers New triage, which opens its dialog', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/triage');
    await expect(page.getByRole('heading', { level: 1, name: 'Triage' })).toBeVisible();
    await page.keyboard.press('ControlOrMeta+b');
    const entry = page.getByRole('button', { name: 'Triage list' });
    await expect(entry).toBeVisible();

    await entry.click();
    const menu = page.getByRole('menu', { name: 'Triage list' });
    await expect(menu.getByText('Past triages')).toBeVisible();
    await menu.getByRole('menuitem', { name: 'New triage', exact: true }).click();

    await expect(page.getByRole('dialog', { name: 'New triage' })).toBeVisible();
    await expect(menu).toHaveCount(0);
  });
});

test.describe('A session’s page in the sidebar (D218)', () => {
  test('Given a triage’s session, when the member opens its page, then the sidebar lights Triage; collapsed, Triage’s entry opens the sessions beside it, the one shown marked', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([SESSION_REPOSITORY]);
    const sessionId = randomUUID();
    await seedTriage({ id: sessionId, projectId: project.id, bugs: [] });

    await page.goto(`/runs/${sessionId}`);
    const sidebar = page.locator('[data-sidebar="sidebar"]');
    await expect(sidebar.getByRole('link', { name: 'Triage', exact: true })).toHaveAttribute(
      'data-active',
      'true',
    );
    await expect(sidebar.getByRole('link', { name: 'Work', exact: true })).toHaveAttribute(
      'data-active',
      'false',
    );

    await page.keyboard.press('ControlOrMeta+b');
    await page.getByRole('button', { name: 'Triage list' }).click();
    const menu = page.getByRole('menu', { name: 'Triage list' });
    await expect(menu.getByText(`Triages of ${project.name}`)).toBeVisible();
    await expect(menu.locator(`a[href$="/runs/${sessionId}"]`)).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

test.describe('The checklist and the banners scroll with the page (D218)', () => {
  test.beforeEach(() => forgetDeveloperRunner());

  test.afterEach(() => forgetDeveloperRunner());

  test('Given the first start not done and a window of 900 × 600, when the member scrolls Settings › Projects, then the checklist goes up with the page and the section’s two panes take the whole height', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 600 });
    await signIn(page);
    await page.goto('/settings/projects');
    const checklist = checklistOf(page);
    await expect(checklist).toBeInViewport();
    const heading = page.getByRole('heading', { level: 1, name: 'Projects' });
    await expect(heading).toBeVisible();

    await mainPane(page).evaluate((pane) => pane.scrollTo(0, pane.scrollHeight));

    await expect(checklist).not.toBeInViewport(OUT_OF_VIEW);
    const top = (await heading.boundingBox())?.y ?? Number.NaN;
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(PAGE_HEADER_PX);
  });

  test('Given the first start not done and a window of 1280 × 800, when the member opens each section of Settings, then each shows its heading under the checklist, and scrolls the checklist away', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page);
    for (const [path, title] of SECTIONS) {
      await page.goto(path);
      await expect(checklistOf(page)).toBeInViewport();
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeInViewport();

      await mainPane(page).evaluate((pane) => pane.scrollTo(0, pane.scrollHeight));

      await expect(checklistOf(page)).not.toBeInViewport(OUT_OF_VIEW);
    }
  });
});

test.describe('The machine’s line in a browser (CONTEXT.md, Machine)', () => {
  test.beforeEach(() =>
    seedDeveloperRunner({ name: 'acme-macbook', version: '0.1.0', protocolVersion: 2 }),
  );

  test.afterEach(() => forgetDeveloperRunner());

  test('Given a machine paired that the API no longer hears, when the member opens the dashboard in a browser, then the sidebar says the connection’s words, never This machine’s head', async ({
    page,
  }) => {
    await signIn(page);
    const sidebar = page.locator('[data-sidebar="sidebar"]');

    await expect(sidebar.getByRole('link', { name: 'Machine offline' })).toHaveAttribute(
      'href',
      /\/settings\/runner$/,
    );
    await expect(
      sidebar.getByRole('link', { name: /^(Ready|Offline|Getting ready…)/ }),
    ).toHaveCount(0);
  });
});

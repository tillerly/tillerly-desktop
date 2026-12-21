import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { API_URL, DASHBOARD_URL, DEVELOPER } from '../stack/stack.constants';
import { signIn } from './support/stack-api';
import type { ManifestIcon, PageType } from './support/support.interface';
import { inATenant } from './support/tenant-pages';

// Signing in and the pages of the frame (D115): an empty email refused beside its field, which reads
// the refusal as its description (D191); a wrong password refused in the API's words; each
// page of the frame showing its heading, in light and dark, with no error of the page or the API;
// Connectors opened from ⌘K (D138); and the dashboard's icons, the helm mark (D140).

// The pages of the frame a signed-in member reaches from the sidebar and Settings, each with the
// heading it opens on.
const PAGES = [
  { path: '/work', heading: 'Work' },
  { path: '/triage', heading: 'Triage' },
  { path: '/builder/start', heading: 'Start Workflow' },
  { path: '/plans/new', heading: 'New plan' },
  { path: '/settings/projects', heading: 'Projects' },
  { path: '/settings/connectors', heading: 'Connectors' },
  { path: '/settings/runner', heading: 'This machine' },
  { path: '/settings/harness', heading: 'Harness' },
  { path: '/settings/teams', heading: 'Teams' },
  { path: '/settings/organization', heading: 'Organization settings' },
] as const;

const THEMES = ['Light', 'Dark'] as const;

// The sidebar's entries, in their order (D138, D149; Policies since D156), and how many sections
// Settings lists for a member of a team who is an organization admin: You's four, then the
// organization's two.
const SIDEBAR_ORDER = [
  'Work',
  'Builder',
  'Plans',
  'Triage',
  'Outcomes',
  'Policies',
  'Settings',
] as const;
const SETTINGS_SECTIONS = 7;

type Theme = (typeof THEMES)[number];

// The ink of each theme (D148, design/dashboard/tokens.css): the commercial's black on white panes,
// and the dark theme derived from it.
const INK: Record<Theme, { background: string; color: string }> = {
  Light: { background: 'rgb(255, 255, 255)', color: 'rgb(15, 17, 17)' },
  Dark: { background: 'rgb(17, 19, 21)', color: 'rgb(246, 247, 245)' },
};

// The dashboard's bundled scripts, as vite build names them: held back, the page is only its HTML and
// its styles.
const DASHBOARD_SCRIPTS = '**/assets/*.js';

// The type of the dashboard: Geist on a 13 px body, and Geist Mono for keys, costs and logs (D142).
const BODY_FONT_SIZE = '13px';
const SANS = 'Geist Variable';
const MONO = 'Geist Mono Variable';

// What the page's body is set in, and what an element of the `font-mono` utility is: the theme maps
// its fonts inline (`@theme inline`), so they are read where they are used, not as variables.
const typeOf = (page: Page): Promise<PageType> =>
  page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const probe = document.createElement('span');
    probe.className = 'font-mono';
    document.body.append(probe);
    const mono = getComputedStyle(probe).fontFamily;
    probe.remove();
    return {
      background: body.backgroundColor,
      color: body.color,
      fontSize: body.fontSize,
      fontFamily: body.fontFamily,
      mono,
    };
  });

// What went wrong while a page was shown: an exception of the page, or an answer of the API that is
// its failure (5xx) rather than a refusal it shows.
const failuresOf = (page: Page): string[] => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(`page error: ${error.message}`));
  page.on('response', (response) => {
    if (response.url().includes('/api/') && response.status() >= 500) {
      failures.push(`${response.status()} ${response.url()}`);
    }
  });
  return failures;
};

test.describe('Signing in, and the pages of the frame (D115)', () => {
  test('Given no email and no password, when the member signs in, then each is refused beside it — announced, read as its description, the email focused — and they stay on the sign-in page', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Both fields are empty: each says what it needs, the email first.
    const email = page.getByRole('textbox', { name: 'Email' });
    await expect(page.getByRole('alert')).toHaveText([
      'Enter an email address.',
      'Enter your password.',
    ]);
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toHaveAccessibleDescription('Enter an email address.');
    await expect(email).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    // Fixed, the email's refusal goes as it is typed, the password keeping its own (D230); then
    // the wrong password is the API's to refuse.
    await email.fill(DEVELOPER.email);
    // Typed whole: the refusal forgotten after the edit, never a render in its middle (D230).
    await expect(email).toHaveValue(DEVELOPER.email);
    await expect(email).toHaveAttribute('aria-invalid', 'false');
    await expect(page.getByRole('alert')).toHaveText(['Enter your password.']);
    await page.getByRole('textbox', { name: 'Password' }).fill('not-the-password-at-all');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Email or password is wrong.')).toBeVisible();
    await expect(email).toHaveAttribute('aria-invalid', 'false');
    await expect(email).not.toHaveAttribute('aria-describedby');
  });

  test('Given a wrong password, when the member signs in, then they are refused in the API’s words and stay on the sign-in page', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Email' }).fill(DEVELOPER.email);
    await page.getByRole('textbox', { name: 'Password' }).fill('not-the-password-at-all');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText('Email or password is wrong.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    // The two halves of the design (07-sign-in): the product beside the form.
    await expect(page.getByText('Keep the decisions.')).toBeVisible();
    await expect(page.getByText('Agents run in your OS sandbox, on your machine.')).toBeVisible();
    // The ways in beside it: an account created alone, a forgotten password reset by email.
    await expect(page.getByRole('link', { name: 'Create one' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Forgot your password?' })).toBeVisible();
  });

  for (const theme of THEMES) {
    test(`Given the member signed in, in the ${theme.toLowerCase()} theme, when they open each page of the frame, then each shows its heading with no error of the page or the API`, async ({
      page,
    }) => {
      const failures = failuresOf(page);
      await signIn(page);
      await page.getByRole('button', { name: /^Open the menu of / }).click();
      await page.getByRole('menuitemradio', { name: theme }).click();
      await expect(page.locator('html')).toHaveClass(theme === 'Dark' ? /\bdark\b/ : /\blight\b/);

      const type = await typeOf(page);
      expect(type.background).toBe(INK[theme].background);
      expect(type.color).toBe(INK[theme].color);
      expect(type.fontSize).toBe(BODY_FONT_SIZE);
      expect(type.fontFamily).toContain(SANS);
      expect(type.mono).toContain(MONO);

      for (const { path, heading } of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      }

      expect(failures).toEqual([]);

      // Opened again with the dashboard's script held back: the page is in its theme from its first
      // paint, before React mounts (public/theme.js), never white in the dark theme.
      await page.route(DASHBOARD_SCRIPTS, (route) => route.abort());
      await page.goto('/');
      await expect(page.locator('html')).toHaveClass(theme === 'Dark' ? /\bdark\b/ : /\blight\b/);
      expect((await typeOf(page)).background).toBe(INK[theme].background);
    });
  }

  test('Given the member signed in, when they press ⌘K and choose Connectors, then Connectors opens, the sidebar listing Settings under You and the organization, and the Runner’s line leading to its section (D138)', async ({
    page,
  }) => {
    await signIn(page);
    const sidebar = page.locator('[data-sidebar="sidebar"]');
    for (const name of SIDEBAR_ORDER) {
      await expect(sidebar.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(sidebar.getByRole('link', { name: /^Machine|No machine yet/ })).toHaveAttribute(
      'href',
      inATenant('/settings/runner'),
    );

    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('dialog').getByRole('option', { name: 'Connectors' }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Connectors' })).toBeVisible();
    const settings = page.getByRole('navigation', { name: 'Settings' });
    await expect(settings.locator('[data-sidebar="group-label"]').first()).toHaveText('You');
    await expect(settings.getByRole('link')).toHaveCount(SETTINGS_SECTIONS);
    await expect(settings.getByRole('link', { name: /^Connectors/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('Given the dashboard, when the browser asks for its icons, then they are the helm mark (D140), with no metadata of the tool that drew them', async ({
    request,
  }) => {
    const favicon = await request.get('/favicon.svg');
    expect(favicon.ok()).toBe(true);
    const mark = await favicon.text();
    expect(mark).toContain('<title>Tillerly</title>');
    expect(mark).toContain('<mask id="eyes">');
    expect(mark).not.toContain('metadata');

    const manifest = await request.get('/site.webmanifest');
    expect(manifest.ok()).toBe(true);
    const icons: ManifestIcon[] = (await manifest.json()).icons;
    expect(icons.map((icon) => icon.src)).toEqual([
      '/icon-192.png',
      '/icon-512.png',
      '/icon-512-maskable.png',
    ]);
    expect(icons.filter((icon) => icon.purpose === 'maskable')).toHaveLength(1);
  });

  test('Given the API asked by hand, when a path it has no route for is asked or a body that is not JSON is sent, then each refusal is JSON in words of its own: no page of the framework, no header naming it, nothing of the body quoted', async ({
    request,
  }) => {
    const outside = await request.get(`${API_URL}/`);
    expect(outside.status()).toBe(404);
    expect(outside.headers()['x-powered-by']).toBeUndefined();
    expect(await outside.json()).toMatchObject({ code: 'ROUTE_NOT_FOUND' });

    const notJson = await request.post('/api/sign-in', {
      headers: { origin: DASHBOARD_URL, 'content-type': 'application/json' },
      data: '{"email": a-secret-looking-text',
    });
    expect(notJson.status()).toBe(400);
    expect(await notJson.json()).toEqual({
      code: 'REQUEST_REJECTED',
      message: 'The body is not JSON.',
    });
  });
});

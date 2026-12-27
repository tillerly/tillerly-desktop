import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Locator, Page } from '@playwright/test';
import { CREDENTIAL_SECRET_MAX_CHARS } from '@tillerly/contracts/credentials/credentials.constants';
import { expect, test } from './support/answers';
import { GITHUB_PATH, REFUSED_TOKEN } from '../vendors/vendors.constants';
import { VENDORS_URL } from '../stack/stack.constants';
import {
  chooseConnector,
  connectorRowOf,
  forgetHarnessReport,
  seedHarnessReport,
} from './support/connectors';
import { fakeVendors, signIn, StackApi, WORKING_TOKEN } from './support/stack-api';

// Proves Settings › Connectors in the browser: an account that is no email and a token far too long
// refused beside their fields, nothing sent; a token tried before it is stored — one the code host
// refuses never saved, nor over a working one (D223) —, then accepted and shown by its last characters
// only, a secret typed over it replacing it, and a change asked before it is left; an address http only
// on this machine (D221), and a credential never following its connector to another server (D222); a
// connector authorized in Claude Code read against what its sessions load (D182) — a server of
// `claude mcp add` refused, the claude.ai connector connected; and what the detail and the banner say of
// a credential — a refusal once, a code host's API URL, a new token keeping its account, a renewal
// asking its expiry again, its days left, its Fix it only where it leads, and what goes with a
// connector deleted.
test.describe('Settings › Connectors: a credential stored and tested in the detail pane, its changes asked before they are left (D31, D99)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await new StackApi(page).withoutBitbucketCredential();
    await page.goto('/settings/connectors');
  });

  test('Given a token the code host refuses, when the member connects it, then the detail says it was refused and not saved, and the connector stays not connected (D223)', async ({
    page,
  }) => {
    await expect(
      page.getByRole('region', { name: 'Code host' }).getByRole('link', { name: /^Bitbucket/ }),
    ).toBeVisible();
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('Account email').fill('developer@acme.test');
    await detail.getByLabel('API token').fill(REFUSED_TOKEN);
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    await expect(
      detail.getByText(
        /^Bitbucket refused this token, so it was not saved and nothing changed: Bitbucket refused the credential \(401\)/,
      ),
    ).toBeVisible();
    await expect(detail.getByRole('region', { name: 'Blocks your runs' })).toHaveCount(0);
    await expect(connectorRowOf(page, 'Bitbucket')).toContainText('Not connected');
    expect((await new StackApi(page).connector('bitbucket')).credential).toBeNull();
  });

  test('Given an account that is no email and a token far too long, when the member connects them, then each field says what it takes, and nothing is sent', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Bitbucket');
    const sent: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('/credential')) sent.push(request.method());
    });
    const email = detail.getByLabel('Account email');
    const token = detail.getByLabel('API token');
    await expect(email).toBeVisible();

    await email.fill('<svg onload=alert(1)>@x');
    await token.fill('x'.repeat(CREDENTIAL_SECRET_MAX_CHARS + 1));
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    await expect(
      detail.getByText(
        'Write the account’s email, such as ada@acme.example, of up to 200 characters.',
      ),
    ).toBeVisible();
    await expect(detail.getByText('Paste a value of up to 4,096 characters.')).toBeVisible();
    await expect(email).toBeFocused();
    expect(sent).toEqual([]);
    expect((await new StackApi(page).connector('bitbucket')).credential).toBeNull();
  });

  test('Given a token stored, then revoked on the code host, when the member tests it, then the detail says it was refused and why, the black card that it blocks runs, and its row is refused', async ({
    page,
  }) => {
    // A token of this attempt's own: a revocation lasts as long as the stack.
    const revokedLater = `a-token-revoked-later-${Date.now()}`;
    const api = new StackApi(page);
    const bitbucket = await api.connector('bitbucket');
    await api.write('PUT', `/connectors/${bitbucket.id}/credential`, {
      label: 'Bitbucket token',
      username: 'developer@acme.test',
      token: revokedLater,
    });
    await fakeVendors.revoke(revokedLater);
    await page.reload();

    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByRole('button', { name: 'Test', exact: true }).click();

    await expect(
      detail.getByText(/Bitbucket refused the credential \(401\)/).first(),
    ).toBeVisible();
    await expect(detail.getByRole('region', { name: 'Blocks your runs' })).toBeVisible();
    await expect(connectorRowOf(page, 'Bitbucket')).toContainText('Refused on');
  });

  test('Given Bitbucket connected, when the member replaces its token with one the code host refuses, then nothing changes: the working token stays stored and still passes its test (D223)', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.connectBitbucket();
    await page.reload();

    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('API token').fill(REFUSED_TOKEN);
    await detail.getByRole('button', { name: 'Test and replace' }).click();

    await expect(
      detail.getByText(/^Bitbucket refused this token, so it was not saved and nothing changed/),
    ).toBeVisible();
    await expect(page.getByText('Bitbucket saved')).toHaveCount(0);
    await detail.getByRole('button', { name: 'Discard' }).click();
    // The stored token tested again, and its answer read: the refused one would fail there.
    const tested = page.waitForResponse(
      (response) => response.url().endsWith('/check') && response.request().method() === 'POST',
    );
    await detail.getByRole('button', { name: 'Test', exact: true }).click();
    expect((await tested).ok()).toBe(true);
    await expect(connectorRowOf(page, 'Bitbucket')).toContainText('Connected');
    await expect(detail.getByRole('region', { name: 'Blocks your runs' })).toHaveCount(0);
  });

  test('Given a token the code host accepts, when the member connects it, then the toast says it at the top, its row is connected, the detail shows it by its last characters only, and a secret typed over it replaces it', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('Account email').fill('developer@acme.test');
    await detail.getByLabel('API token').fill(WORKING_TOKEN);
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    const saved = page.getByText('Bitbucket saved');
    await expect(saved).toBeVisible();
    // Said at the top, away from the footer whose buttons are pressed next.
    const box = await saved.boundingBox();
    expect(box?.y ?? Infinity).toBeLessThan((page.viewportSize()?.height ?? 0) / 2);
    await expect(connectorRowOf(page, 'Bitbucket')).toContainText('Connected');
    // Its facts, written by the connector's mapper field by field: the test just passed, the account
    // the credential names.
    const facts = detail.getByText('Last test');
    await facts.scrollIntoViewIfNeeded();
    await expect(detail).toContainText('just now · Connected');
    await expect(detail).toContainText('Accountdeveloper@acme.test');
    // What the test says depends on the projects other specs imported ("Can read the pull requests of
    // …" with one, "The credential works" with none): the credential's state is what it proves.
    await expect(
      detail.getByText(/Can read the pull requests of|The credential works/).first(),
    ).toBeVisible();
    await expect(detail.getByLabel('API token')).toHaveValue('');
    await expect(detail.getByLabel('API token')).toHaveAttribute('placeholder', /^••••/);
    await expect(detail).not.toContainText(WORKING_TOKEN);
    // Stored, nothing is left to send: the one button says Save and waits for a change, the
    // credential can be removed, and a new secret typed over it is a replacement, not a connection.
    await expect(detail.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await expect(detail.getByRole('button', { name: 'Remove', exact: true })).toBeVisible();
    await detail.getByLabel('API token').fill('another-token');
    await expect(
      detail.getByRole('button', { name: 'Test and replace', exact: true }),
    ).toBeEnabled();
    await expect(detail.getByRole('button', { name: 'Test and connect', exact: true })).toHaveCount(
      0,
    );
  });

  test('Given an expiry already past — a year typed as two digits —, when the member connects the token, then the detail says the day is past, nothing is saved, and the page reads again whole; the date field offers today at the earliest (D214)', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('Account email').fill('developer@acme.test');
    await detail.getByLabel('API token').fill(WORKING_TOKEN);
    const expires = detail.getByLabel('Expires on');
    await expect(expires).toHaveAttribute('min', /^\d{4}-\d{2}-\d{2}$/);
    await expires.fill('0026-10-01');
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    const past = detail.getByText(
      '0026-10-01 is already past: a credential expires today at the earliest.',
    );
    await past.scrollIntoViewIfNeeded();
    await expect(past).toBeVisible();
    await expect(page.getByText('Bitbucket saved')).toHaveCount(0);
    await page.reload();
    await expect(connectorRowOf(page, 'Bitbucket')).toBeVisible();
    await expect(connectorRowOf(page, 'Bitbucket')).not.toContainText('Connected');
  });

  test('Given a save the API refused on one connector, when the member chooses another, then the refusal stays with the one refused: the next panel says nothing of it', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('Account email').fill('developer@acme.test');
    await detail.getByLabel('API token').fill(WORKING_TOKEN);
    await detail.getByLabel('Expires on').fill('0026-10-01');
    await detail.getByRole('button', { name: 'Test and connect' }).click();
    const refused = detail.getByText(/is already past: a credential expires today at the earliest/);
    await refused.scrollIntoViewIfNeeded();
    await expect(refused).toBeVisible();

    await connectorRowOf(page, 'Jira').click();
    await page
      .getByRole('alertdialog', { name: 'Discard your changes to Bitbucket?' })
      .getByRole('button', { name: 'Discard' })
      .click();

    await expect(detail.getByRole('heading', { name: 'Jira', exact: true })).toBeVisible();
    await expect(refused).toHaveCount(0);
  });

  test('Given Slack, which fills no role, when the member chooses it, then its detail says an agent reaches its tools through a rule of their Policy (D153)', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Slack');

    await expect(
      detail.getByText(
        'It fills no role of a project: an agent reaches its tools only when a rule of your Policy allows them.',
      ),
    ).toBeVisible();
  });

  test('Given the member adding their own MCP server, when they name it workflow or give it a javascript: address, or an http one of another machine, then each field is refused with why and nothing is added (D153, D221)', async ({
    page,
  }) => {
    // The page read first, as a person sees it: a menu opened while it still loads can close as the
    // page settles.
    await expect(connectorRowOf(page, 'GitHub')).toBeVisible();
    await page.getByRole('button', { name: 'Add a connector' }).click();
    await page.getByRole('menuitem', { name: 'Your own MCP server' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add an MCP server' });
    // It fills no role: a rule of the Policy grants its tools (D153).
    await expect(
      dialog.getByText(
        'Any remote MCP server over HTTP, with a stored credential. It fills no role of a project: an agent reaches its tools only when a rule of your Policy allows them.',
      ),
    ).toBeVisible();
    await dialog.getByLabel('Key').fill('workflow');
    await dialog.getByLabel('Name').fill('Sentry');
    await dialog.getByLabel('URL').fill('javascript:alert(1)//');
    await dialog.getByRole('button', { name: 'Add' }).click();

    await expect(dialog.getByText(/never workflow or runner/)).toBeVisible();
    const urlRefused = dialog.getByText(
      'Write a full URL starting with https:// — http:// only for an address on this machine.',
    );
    await expect(urlRefused).toBeVisible();
    // Its token would cross the network unencrypted: http is for this machine alone.
    await dialog.getByLabel('Key').fill('sentry');
    await dialog.getByLabel('URL').fill('http://mcp.sentry.dev/mcp');
    await dialog.getByRole('button', { name: 'Add' }).click();
    await expect(dialog.getByText(/never workflow or runner/)).toHaveCount(0);
    await expect(urlRefused).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(connectorRowOf(page, 'Sentry')).toHaveCount(0);
  });

  test('Given a token typed and not sent, when the member chooses another connector, then it asks first: Keep editing stays with it, Discard goes', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('API token').fill('not-sent');

    await connectorRowOf(page, 'Jira').click();
    const ask = page.getByRole('alertdialog', { name: 'Discard your changes to Bitbucket?' });
    await ask.getByRole('button', { name: 'Keep editing' }).click();
    await expect(detail.getByLabel('API token')).toHaveValue('not-sent');

    await connectorRowOf(page, 'Jira').click();
    await ask.getByRole('button', { name: 'Discard' }).click();
    await expect(detail.getByRole('heading', { name: 'Jira', exact: true })).toBeVisible();
  });
});

// What the detail sent saved, then tested: its toast, at the top and away from the footer, waited out
// so that the next save's toast is its own, never this one still said.
const saveThenTest = async (page: Page, detail: Locator, name: string): Promise<void> => {
  await detail.getByRole('button', { name: 'Save', exact: true }).click();
  const saved = page.getByText(`${name} saved`);
  await expect(saved).toBeVisible();
  await expect(saved).toBeHidden();
  await detail.getByRole('button', { name: 'Test', exact: true }).click();
};

// The name the Datadog connector of the catalogue knows its claude.ai connector by.
const DATADOG_SERVER = 'claude_ai_Datadog';

test.describe('Settings › Connectors: a connector authorized in Claude Code is read against what its sessions load (D182)', () => {
  test.afterEach(async ({ page }) => {
    const api = new StackApi(page);
    const datadog = await api.connector('datadog');
    await api.write('PATCH', `/connectors/${datadog.id}`, { harnessServerName: DATADOG_SERVER });
    await forgetHarnessReport();
  });

  test('Given Claude Code listing a server of claude mcp add as connected beside the claude.ai connector, when the member names it on Datadog and tests it, then the detail says the sessions load only claude.ai connectors and to store a credential; named as the claude.ai connector again, it is connected; Atlassian is born with a credential stored here', async ({
    page,
  }) => {
    await signIn(page);
    await seedHarnessReport([
      { name: 'Datadog', status: 'connected' },
      { name: 'claude.ai Datadog', status: 'connected' },
    ]);
    await page.goto('/settings/connectors');

    // The server of claude mcp add: listed connected, never loaded by a session.
    const detail = await chooseConnector(page, 'Datadog');
    const serverName = detail.getByLabel(/^Server name in/);
    await serverName.fill('Datadog');
    await saveThenTest(page, detail, 'Datadog');
    const refused = detail.getByText(
      "Datadog is not a claude.ai connector: Claude Code's sessions load only the claude.ai connectors of its account, never a server added with claude mcp add. Store a credential here, or use a claude.ai connector",
    );
    // Below the fields, as the member scrolls the detail to read it.
    await refused.scrollIntoViewIfNeeded();
    await expect(refused).toBeVisible();
    await expect(connectorRowOf(page, 'Datadog')).toContainText('Problem');

    // The claude.ai connector: what a session loads.
    await serverName.fill('claude.ai Datadog');
    await saveThenTest(page, detail, 'Datadog');
    const connected = detail.getByText('Connected through Claude Code (claude.ai Datadog)');
    await connected.scrollIntoViewIfNeeded();
    await expect(connected).toBeVisible();

    // Atlassian asks for its credential, and no longer for a server of Claude Code.
    const atlassian = await chooseConnector(page, 'Atlassian');
    await expect(atlassian.getByRole('radio', { name: 'Credential stored here' })).toBeChecked();
    await expect(atlassian.getByLabel('API token')).toBeVisible();
    await expect(atlassian.getByLabel(/^Server name in/)).toHaveCount(0);
  });
});

// A repository of the fake Bitbucket, made a project whose Tickets are on the built-in Jira site.
const ON_JIRA = 'acme/service-58';

// How long the banner may take to say a credential is gone: less than its own poll (SLOW_MS, 15 s),
// so that only the write's effect can read the alerts again in time (D197).
const READ_AGAIN_MS = 5_000;

test.describe("Settings › Connectors: a credential removed is said by the banner at once, the write's effect reading the alerts again (D197)", () => {
  test.afterEach(async ({ page }) => {
    await new StackApi(page).connectJira();
  });

  test('Given a project whose Tickets are on Jira, when the member removes the Jira credential on Settings › Connectors, then the banner says Jira is not connected within seconds, before the alerts are polled again, and Jira stays not connected once the page is reloaded', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([ON_JIRA]);
    await api.ticketsOnJira(project.id, 'PAY');
    await api.connectJira();
    await page.goto('/settings/connectors');
    const notConnected = page.getByRole('alert').filter({ hasText: 'Jira not connected' });
    await expect(connectorRowOf(page, 'Jira')).toContainText('Connected');
    await expect(notConnected).toHaveCount(0);

    const detail = await chooseConnector(page, 'Jira');
    await detail.getByRole('button', { name: 'Remove', exact: true }).click();
    const ask = page.getByRole('alertdialog', { name: 'Remove Jira token?' });
    await ask.getByRole('button', { name: 'Remove', exact: true }).click();

    await expect(connectorRowOf(page, 'Jira')).toContainText('Not connected');
    await expect(notConnected).toBeVisible({ timeout: READ_AGAIN_MS });
    await expect(notConnected).toContainText('The agents need it: add its credential');

    // The removal was stored, not only shown: read again from the API, Jira's row has no credential.
    await page.reload();
    await expect(connectorRowOf(page, 'Jira')).toContainText('Not connected');
    await expect(notConnected).toBeVisible();
  });
});

// A connector of the member's own, made for one test: its key, its name and its address.
const OWN_SERVER = {
  key: 'e2e-sentry',
  name: 'Sentry of e2e',
  url: 'https://mcp.sentry.example/mcp',
};

const DAY_MS = 24 * 60 * 60 * 1000;

// A credential's last valid day, the days given after today (UTC's, as the API counts): a week away,
// or yesterday — the last day the API still takes, already past.
const dayAfter = (days: number): Date => new Date(Date.now() + days * DAY_MS);
const isoDayOf = (date: Date): string => date.toISOString().slice(0, 10);

// A day as the page and the API's sentences write it, in English: "1 Jan 2020".
const dayInWordsOf = (date: Date): string =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);

// What the detail and the banner say of a credential: each fact once, in the field's own words, and
// the way to fix it only where it leads somewhere.
test.describe('Settings › Connectors: what the detail and the banner say of a credential', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test.afterEach(async ({ page }) => {
    const api = new StackApi(page);
    await api.withoutGitHubCredential();
    await api.connectJira();
  });

  test('Given GitHub’s token refused, when the member tests it on its panel, then the refusal is said once, its URL is github.com read-only, and the banner offers no Fix it there; from Jira’s panel, Fix it leads to GitHub’s', async ({
    page,
  }) => {
    const api = new StackApi(page);
    const github = await api.connector('github');
    await api.write('PATCH', `/connectors/${github.id}`, { url: `${VENDORS_URL}${GITHUB_PATH}` });
    // Stored while GitHub accepted it, then revoked there: a refused token is never stored (D223).
    const revokedLater = `a-github-token-revoked-later-${Date.now()}`;
    await api.write('PUT', `/connectors/${github.id}/credential`, {
      label: 'GitHub token',
      token: revokedLater,
    });
    await fakeVendors.revoke(revokedLater);
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'GitHub');
    await detail.getByRole('button', { name: 'Test', exact: true }).click();
    const refusal = 'GitHub refused the token (401): it is wrong, expired or revoked';
    await expect(detail.getByText(refusal).first()).toBeVisible();
    // One sentence per refusal, however many of GitHub's roles were checked.
    await expect(detail.getByText(`${refusal}; ${refusal}`)).toHaveCount(0);
    // Its address is the hosted service, read-only — never a site of Atlassian's to type.
    const hosted = detail.getByLabel('Hosted on');
    await expect(hosted).toHaveValue('github.com');
    await expect(hosted).not.toBeEditable();
    await expect(
      detail.getByText('Only github.com for now: a self-managed GitHub is not supported yet.'),
    ).toBeVisible();
    await expect(detail.getByLabel('Site URL')).toHaveCount(0);

    // On GitHub's own panel, the banner's Fix it would lead nowhere.
    const banner = page.getByRole('alert').filter({ hasText: 'GitHub credential refused' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Fix it' })).toHaveCount(0);
    await chooseConnector(page, 'Jira');
    await banner.getByRole('link', { name: 'Fix it' }).click();
    await expect(detail.getByRole('heading', { name: 'GitHub', exact: true })).toBeVisible();
  });

  test('Given Jira connected with its account email, when the member types a new API token alone and replaces the credential, then it is saved with the stored account, refused for none', async ({
    page,
  }) => {
    await new StackApi(page).connectJira();
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'Jira');
    await expect(detail.getByLabel('Account email')).toHaveAttribute(
      'placeholder',
      'developer@acme.test',
    );
    await detail.getByLabel('API token').fill(WORKING_TOKEN);
    await detail.getByRole('button', { name: 'Test and replace', exact: true }).click();

    await expect(page.getByText('Jira saved')).toBeVisible();
    await expect(detail.getByText(/needs the account email/)).toHaveCount(0);
    await expect(connectorRowOf(page, 'Jira')).toContainText('Connected');
  });

  test('Given Jira’s credential valid to a day a week away, when the page shows it, then its row and the banner say it expires in 7 days', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.connectJira();
    const jira = await api.connector('jira');
    await api.write('PUT', `/connectors/${jira.id}/credential`, {
      label: 'Jira token',
      username: 'developer@acme.test',
      token: WORKING_TOKEN,
      expiresAt: isoDayOf(dayAfter(7)),
    });
    await page.goto('/settings/connectors');

    await expect(connectorRowOf(page, 'Jira')).toContainText('Expires in 7 days');
    await expect(
      page.getByRole('alert').filter({ hasText: 'Jira credential expires in 7 days' }),
    ).toBeVisible();
  });

  test('Given Jira’s credential expiring in 7 days, when the member types a new token, then Test is not offered and the expiry starts empty; tested and replaced, the alert the renewal answers is gone (D223)', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.connectJira();
    const jira = await api.connector('jira');
    await api.write('PUT', `/connectors/${jira.id}/credential`, {
      label: 'Jira token',
      username: 'developer@acme.test',
      token: WORKING_TOKEN,
      expiresAt: isoDayOf(dayAfter(7)),
    });
    await page.goto('/settings/connectors');
    const expiring = page
      .getByRole('alert')
      .filter({ hasText: 'Jira credential expires in 7 days' });
    await expect(expiring).toBeVisible();

    const detail = await chooseConnector(page, 'Jira');
    const testButton = detail.getByRole('button', { name: 'Test', exact: true });
    const expiry = detail.getByLabel('Expires on');
    await expect(testButton).toBeVisible();
    await expect(expiry).toHaveValue(isoDayOf(dayAfter(7)));
    await detail.getByLabel('API token').fill('a-renewed-jira-token');
    await expect(testButton).toHaveCount(0);
    await expiry.scrollIntoViewIfNeeded();
    await expect(expiry).toHaveValue('');
    await detail.getByRole('button', { name: 'Test and replace', exact: true }).click();

    await expect(page.getByText('Jira saved')).toBeVisible();
    await expect(connectorRowOf(page, 'Jira')).toContainText('Connected');
    await expect(connectorRowOf(page, 'Jira')).not.toContainText('Expires in');
    await expect(expiring).toHaveCount(0);
  });

  test('Given Jira’s credential whose last valid day was yesterday, when the page shows it, then its row, its black card and the banner write that day one way, in words', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.connectJira();
    const jira = await api.connector('jira');
    const yesterday = dayAfter(-1);
    await api.write('PUT', `/connectors/${jira.id}/credential`, {
      label: 'Jira token',
      username: 'developer@acme.test',
      token: WORKING_TOKEN,
      expiresAt: isoDayOf(yesterday),
    });
    await page.goto('/settings/connectors');

    const words = dayInWordsOf(yesterday);
    await expect(connectorRowOf(page, 'Jira')).toContainText(`Expired on ${words}`);
    const detail = await chooseConnector(page, 'Jira');
    await expect(detail.getByRole('region', { name: 'Blocks your runs' })).toContainText(
      `This credential of Jira expired on ${words}.`,
    );
    await expect(
      page.getByRole('alert').filter({ hasText: `It expired on ${words}` }),
    ).toBeVisible();
    // Never the same day as the API's ISO form.
    await expect(page.getByText(isoDayOf(yesterday))).toHaveCount(0);
  });

  test('Given the Buildkite connector, when the member reads its help, then it points at the API URL field below it', async ({
    page,
  }) => {
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'Buildkite');

    await expect(detail.getByText(/Set the API URL below to/)).toBeVisible();
    await expect(detail.getByLabel('API URL')).toBeVisible();
  });

  test('Given an MCP server of the member’s own, when they delete it, then the dialog says its credential and the rules of their Policy for its tools go with it, and it is gone', async ({
    page,
  }) => {
    const api = new StackApi(page);
    const known = await api.get<{ id: string; key: string }[]>('/connectors');
    const left = known.find((connector) => connector.key === OWN_SERVER.key);
    if (left !== undefined) {
      await api.write('DELETE', `/connectors/${left.id}`);
    }
    await api.write('POST', '/connectors', {
      key: OWN_SERVER.key,
      name: OWN_SERVER.name,
      url: OWN_SERVER.url,
      authScheme: 'bearer',
    });
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, OWN_SERVER.name);
    await detail.getByRole('button', { name: 'Delete connector' }).click();
    const ask = page.getByRole('alertdialog', { name: `Delete ${OWN_SERVER.name}?` });
    await expect(
      ask.getByText(
        'Its credential is deleted too, and so are the rules of your Policy that allow its tools.',
        { exact: false },
      ),
    ).toBeVisible();
    await ask.getByRole('button', { name: 'Delete', exact: true }).click();

    await expect(connectorRowOf(page, OWN_SERVER.name)).toHaveCount(0);
  });
});

test.describe('Settings › Connectors: a credential goes only to the server it was given for (D222)', () => {
  let listener: Listener;

  test.beforeEach(async ({ page }) => {
    await signIn(page);
    listener = await listening();
  });

  test.afterEach(async ({ page }) => {
    await listener.close();
    await new StackApi(page).connectBuildkite();
  });

  test('Given Buildkite connected, when its API URL is moved to another server, then the form asks the token again, and a move sent by a script deletes the stored token with it: the new server never receives it', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.connectBuildkite();
    const buildkite = await api.connector('buildkite');
    const elsewhere = `${listener.url}/v2/organizations/acme`;
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'Buildkite');
    const tokenAgain = detail.getByText(
      'The address moves to another server: the stored token is never sent there. Type it again to save.',
    );
    await expect(detail.getByText('Stored encrypted. Never shown again')).toBeVisible();
    await expect(tokenAgain).toHaveCount(0);
    await detail.getByLabel('API URL').fill(elsewhere);
    await tokenAgain.scrollIntoViewIfNeeded();
    await expect(tokenAgain).toBeVisible();
    await expect(detail.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    // Typed again, the token may be saved: the button tests it on the new address first.
    await detail.getByLabel('Token').fill('a-token-for-the-new-server');
    await expect(
      detail.getByRole('button', { name: 'Test and replace', exact: true }),
    ).toBeEnabled();
    await detail.getByRole('button', { name: 'Discard' }).click();

    // A script of the page, with no click: the address moves, the credential goes with the move.
    await api.write('PATCH', `/connectors/${buildkite.id}`, { url: elsewhere });
    expect((await api.connector('buildkite')).credential).toBeNull();
    expect(listener.authorizations.filter((each) => each !== undefined)).toEqual([]);
    await page.reload();
    await expect(connectorRowOf(page, 'Buildkite')).toContainText('Not connected');
  });
});

// A server of the test's own on another port — another origin than the fake vendors' —, keeping the
// Authorization header of every request it receives.
interface Listener {
  url: string;
  authorizations: (string | undefined)[];
  close: () => Promise<void>;
}

const listening = async (): Promise<Listener> => {
  const authorizations: (string | undefined)[] = [];
  const server: Server = createServer((request, response) => {
    authorizations.push(request.headers.authorization);
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end('[]');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    authorizations,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

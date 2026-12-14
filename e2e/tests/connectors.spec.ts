import type { Locator, Page } from '@playwright/test';
import { expect, test } from './support/answers';
import { REFUSED_TOKEN } from '../vendors/vendors.constants';
import {
  chooseConnector,
  connectorRowOf,
  forgetHarnessReport,
  seedHarnessReport,
} from './support/connectors';
import { signIn, StackApi, WORKING_TOKEN } from './support/stack-api';

// Proves Settings › Connectors in the browser: a code host's token refused, then accepted and
// shown by its last characters only, a secret typed over it replacing it, and a change asked
// before it is left; and a connector authorized in Claude Code read against what its sessions
// load (D182) — a server of `claude mcp add` refused, the claude.ai connector connected.
test.describe('Settings › Connectors: a credential stored and tested in the detail pane, its changes asked before they are left (D31, D99)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await new StackApi(page).withoutBitbucketCredential();
    await page.goto('/settings/connectors');
  });

  test('Given a token the code host refuses, when the member connects it, then the detail says it was refused and why, the black card that it blocks runs, and its row is refused', async ({
    page,
  }) => {
    await expect(
      page.getByRole('region', { name: 'Code host' }).getByRole('link', { name: /^Bitbucket/ }),
    ).toBeVisible();
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('Account email').fill('developer@acme.test');
    await detail.getByLabel('API token').fill(REFUSED_TOKEN);
    await detail.getByRole('button', { name: 'Connect' }).click();

    await expect(
      detail.getByText(/Bitbucket refused the credential \(401\)/).first(),
    ).toBeVisible();
    await expect(detail.getByRole('region', { name: 'Blocks your runs' })).toBeVisible();
    await expect(connectorRowOf(page, 'Bitbucket')).toContainText('Refused on');
  });

  test('Given a token the code host accepts, when the member connects it, then its row is connected, the detail shows it by its last characters only, and a secret typed over it replaces it', async ({
    page,
  }) => {
    const detail = await chooseConnector(page, 'Bitbucket');
    await detail.getByLabel('Account email').fill('developer@acme.test');
    await detail.getByLabel('API token').fill(WORKING_TOKEN);
    await detail.getByRole('button', { name: 'Connect' }).click();

    await expect(page.getByText('Bitbucket saved')).toBeVisible();
    await expect(connectorRowOf(page, 'Bitbucket')).toContainText('Connected');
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
      detail.getByRole('button', { name: 'Replace the credential', exact: true }),
    ).toBeEnabled();
    await expect(detail.getByRole('button', { name: 'Connect', exact: true })).toHaveCount(0);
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

// What the detail sent saved, then tested: its toast waited out first — it covers the footer, and a
// pointer resting on it keeps it there.
const saveThenTest = async (page: Page, detail: Locator, name: string): Promise<void> => {
  await detail.getByRole('button', { name: 'Save', exact: true }).click();
  const saved = page.getByText(`${name} saved`);
  await expect(saved).toBeVisible();
  await page.mouse.move(0, 0);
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

  test('Given a project whose Tickets are on Jira, when the member removes the Jira credential on Settings › Connectors, then the banner says Jira is not connected within seconds, before the alerts are polled again', async ({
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
  });
});

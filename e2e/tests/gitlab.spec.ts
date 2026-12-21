import type { Page } from '@playwright/test';
import { expect, test } from './support/answers';
import {
  FAKE_GITLAB_PROJECTS,
  GITLAB_PATH,
  LEGACY_GITLAB_TOKEN,
} from '../vendors/vendors.constants';
import { VENDORS_URL } from '../stack/stack.constants';
import { chooseConnector, connectorRowOf } from './support/connectors';
import { signIn, StackApi, WORKING_TOKEN } from './support/stack-api';
import type { BranchPageRow, ImportablePageRow } from './support/support.interface';

// GitLab as a code host on the fake GitLab (D162, D166): a fine-grained token connected, its secret
// never shown, its help saying where it is made, whatever slashes the card's URL ends with; a legacy
// token its MCP server refuses said refused in GitLab's words; and an import from GitLab beside
// Bitbucket's and GitHub's, its branches in the order of their commits.

// GitLab's card on the fake GitLab, with no credential: what the member opens to connect a token.
// The URL is the fake's own unless a test writes it another way.
const openEmptyGitLabCard = async (page: Page, url = `${VENDORS_URL}${GITLAB_PATH}`) => {
  await signIn(page);
  const api = new StackApi(page);
  const gitlab = await api.connector('gitlab');
  await api.write('PATCH', `/connectors/${gitlab.id}`, { url });
  if (gitlab.credential !== null) {
    await api.write('DELETE', `/connectors/${gitlab.id}/credential`);
  }
  await page.goto('/settings/connectors');
  return chooseConnector(page, 'GitLab');
};

// GitLab's code host (D162) over the fake GitLab's REST API: its card, an import from it beside
// Bitbucket's and GitHub's, and its branches, which GitLab lists by name, in the order of their
// commits.
test.describe('GitLab as a code host: its token tested, its projects imported', () => {
  test('Given a fine-grained token GitLab accepts, when the member connects it in GitLab’s detail, then its row says it is connected, without its secret, and its help says where the token is made', async ({
    page,
  }) => {
    const detail = await openEmptyGitLabCard(page);
    // The token's steps, in the words of GitLab's token page (D166).
    const steps = detail.getByRole('listitem');
    await expect(steps).toHaveCount(5);
    await expect(steps.nth(0)).toContainText('Fine-grained token, not a legacy one');
    await expect(steps.nth(2)).toContainText('Read, Create and Update on Work Item');
    await expect(steps.nth(3)).toContainText('Execute on MCP tool');
    await expect(detail).toContainText('MCP client access → Allow connection to GitLab');
    await detail.getByLabel(/token/i).fill(WORKING_TOKEN);
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    await expect(connectorRowOf(page, 'GitLab')).toContainText('Connected');
    // The test asked GitLab's MCP server too, under the card's URL, as the agents reach it (D166).
    await expect(detail).toContainText("The agents can use GitLab's MCP server: 5 tools");
    await expect(detail).not.toContainText(WORKING_TOKEN);
  });

  test('Given a GitLab URL that ends with slashes, when the member connects its token and imports from it, then the token is accepted, the agents’ MCP server is reached and its projects are listed: no path is joined after a slash (D166)', async ({
    page,
  }) => {
    const detail = await openEmptyGitLabCard(page, `${VENDORS_URL}${GITLAB_PATH}///`);
    await detail.getByLabel(/token/i).fill(WORKING_TOKEN);
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    await expect(connectorRowOf(page, 'GitLab')).toContainText('Connected');
    await expect(detail).toContainText("The agents can use GitLab's MCP server: 5 tools");
    const listed = await new StackApi(page).get<ImportablePageRow>(
      '/projects/import?codeHost=gitlab',
    );
    expect(listed.repositories.map(({ slug }) => slug)).toEqual(FAKE_GITLAB_PROJECTS);
  });

  test('Given a legacy token, which GitLab’s REST API takes and its MCP server refuses, when the member connects it, then its detail says the agents’ MCP server refused it, in GitLab’s words, and that it was not saved: the row stays not connected (D166, D223)', async ({
    page,
  }) => {
    const detail = await openEmptyGitLabCard(page);
    await detail.getByLabel(/token/i).fill(LEGACY_GITLAB_TOKEN);
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    await expect(detail).toContainText(
      "GitLab refused this token, so it was not saved and nothing changed: GitLab's MCP server, which the agents use, refused the token (403)",
    );
    await expect(detail).toContainText('insufficient_scope');
    await expect(connectorRowOf(page, 'GitLab')).toContainText('Not connected');
    await expect(detail.getByRole('region', { name: 'Blocks your runs' })).toHaveCount(0);
    await expect(detail).not.toContainText(LEGACY_GITLAB_TOKEN);
  });

  test('Given credentials on Bitbucket and on GitLab, when the member chooses GitLab in the import and imports a project in a group of a group, then its project is listed, off, named after the last segment of its path, and its base branch is chosen among its branches, the most recently committed first', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectGitLab();
    await page.goto('/settings/projects');
    await page.getByRole('radio', { name: 'Your code host' }).click();

    await page.getByRole('button', { name: 'Import from the code host' }).click();
    const dialog = page.getByRole('dialog', { name: 'Import from the code host' });
    const codeHost = dialog.getByRole('combobox', { name: 'Code host' });
    // Bitbucket's first, the plug-ins' order: its repositories are listed until GitLab is chosen.
    await expect(codeHost).toHaveValue('bitbucket');
    await codeHost.selectOption('gitlab');
    await expect(dialog.getByRole('checkbox', { name: 'acme/toolbox' })).toBeVisible();
    await dialog.getByRole('checkbox', { name: 'acme/platform/billing' }).check();
    await dialog.getByRole('button', { name: 'Import 1' }).click();

    await expect(page.getByRole('switch', { name: 'Enable billing' })).not.toBeChecked();

    // GitLab lists branches by name, `main` among the last: the adapter orders them by their commits.
    const [billing] = await api.importRepositories(['acme/platform/billing'], 'gitlab');
    const branches = await api.get<BranchPageRow>(`/projects/${billing.id}/branches`);
    expect(branches.branches.slice(0, 3).map(({ name }) => name)).toEqual([
      'main',
      'release/01',
      'release/02',
    ]);
    expect(branches.nextCursor).not.toBeNull();
  });

  test('Given exactly one page of projects on GitLab, a full one, when the member opens the import, then every project is listed, the least recently active last, and GitLab naming no page after it, none is offered', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitLab();
    await page.goto('/settings/projects');
    await page.getByRole('radio', { name: 'Your code host' }).click();

    await page.getByRole('button', { name: 'Import from the code host' }).click();
    const dialog = page.getByRole('dialog', { name: 'Import from the code host' });
    await dialog.getByRole('combobox', { name: 'Code host' }).selectOption('gitlab');
    const last = dialog.getByRole('checkbox', { name: 'acme/archive/old-45' });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeVisible();

    // The page the dialog read: the cursor of a next page is GitLab's header, not a page found full.
    const listed = await api.get<ImportablePageRow>('/projects/import?codeHost=gitlab');
    expect(listed.repositories.map(({ slug }) => slug)).toEqual(FAKE_GITLAB_PROJECTS);
    expect(listed.nextCursor).toBeNull();
  });
});

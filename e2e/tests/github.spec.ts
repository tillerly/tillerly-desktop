import { expect, test } from './support/answers';
import { GITHUB_PATH } from '../vendors/vendors.constants';
import { VENDORS_URL } from '../stack/stack.constants';
import { chooseConnector, connectorRowOf } from './support/connectors';
import { signIn, StackApi, WORKING_TOKEN } from './support/stack-api';

// GitHub's code host (D129) over the fake GitHub's GraphQL API: its card, and an import from it
// beside Bitbucket's.
test.describe('GitHub as a code host: its token tested, its repositories imported', () => {
  test('Given a fine-grained token GitHub accepts, when the member connects it in GitHub’s detail, then its row says it is connected, without its secret', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    const github = await api.connector('github');
    await api.write('PATCH', `/connectors/${github.id}`, { url: `${VENDORS_URL}${GITHUB_PATH}` });
    if (github.credential !== null) {
      await api.write('DELETE', `/connectors/${github.id}/credential`);
    }
    await page.goto('/settings/connectors');

    const detail = await chooseConnector(page, 'GitHub');
    await detail.getByLabel(/token/i).fill(WORKING_TOKEN);
    await detail.getByRole('button', { name: 'Test and connect' }).click();

    await expect(connectorRowOf(page, 'GitHub')).toContainText('Connected');
    await expect(detail).not.toContainText(WORKING_TOKEN);
  });

  test('Given credentials on Bitbucket and on GitHub, when the member chooses GitHub in the import and imports a repository of it, then its project is listed, off, on GitHub', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectGitHub();
    await page.goto('/settings/projects');
    await page.getByRole('radio', { name: 'Your code host' }).click();

    await page.getByRole('button', { name: 'Import from the code host' }).click();
    const dialog = page.getByRole('dialog', { name: 'Import from the code host' });
    const codeHost = dialog.getByRole('combobox', { name: 'Code host' });
    // Bitbucket's first, the plug-ins' order: its repositories are listed until GitHub is chosen.
    await expect(codeHost).toHaveValue('bitbucket');
    await expect(dialog.getByRole('checkbox', { name: 'acme/service-01' })).toBeVisible();
    await codeHost.selectOption('github');
    await dialog.getByRole('checkbox', { name: 'acme/shop' }).check();
    await dialog.getByRole('button', { name: 'Import 1' }).click();

    await expect(page.getByRole('switch', { name: 'Enable shop' })).not.toBeChecked();
  });
});

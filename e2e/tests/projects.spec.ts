import { randomUUID } from 'node:crypto';
import { connectorViewSchema } from '@tillerly/contracts/connectors/connectors.validators';
import { expect, test } from './support/answers';
import { connectorDetailOf } from './support/connectors';
import { chooseProject, projectDetailOf, projectRowOf } from './support/projects';
import { FakeRunner, forgetDeveloperRunner } from './support/runners';
import { fakeVendors, signIn, StackApi } from './support/stack-api';

// Settings › Projects, driven in the browser on the stack with the vendors faked: repositories
// imported from the code host past its first page, a base branch chosen past the picker's first
// page or by its name, a change not saved asked about before another project (D120), one made while the
// save before it is on its way kept in the form, and the clones
// of a folder read as their code host's repositories from their remote (D164).
//
// The fake code host's repositories are more than one page of the import (50), its branches more than
// one page of the base branch's picker (vendors.constants.ts): each list loads the next page by the
// cursor the API answered.
test.describe('Settings › Projects: a repository imported from the code host, its base branch chosen, its changes asked before they are left (D120)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await new StackApi(page).connectBitbucket();
    await page.goto('/settings/projects');
    await page.getByRole('radio', { name: 'Your code host' }).click();
  });

  test('Given more repositories than a page, when the member loads more and imports one of the second page, then its project is listed, off — the dialog says to turn it on once its row says where its tickets are', async ({
    page,
  }) => {
    // On the code host, the source switched back keeps the projects' configuration, and says when the
    // folder's show again (D66).
    await expect(
      page.getByText(
        'One or the other, never a mix. Switching keeps your configuration: back to your folder, each project shows again once the folder lists its clone.',
      ),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Import from the code host' }).click();
    const dialog = page.getByRole('dialog', { name: 'Import from the code host' });
    await expect(
      dialog.getByText(
        'The repositories your code host credential reads. An imported one starts off: turn it on once its row says where its tickets are.',
      ),
    ).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: 'acme/service-50' })).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: 'acme/service-51' })).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Load more' }).click();
    await dialog.getByRole('checkbox', { name: 'acme/service-55' }).check();
    await dialog.getByRole('button', { name: 'Import' }).click();

    await expect(page.getByRole('switch', { name: 'Enable service-55' })).not.toBeChecked();
    // Their machine clones them: the first start's checklist asks no folder of them.
    const checklist = page.getByRole('region', { name: 'Before the agents can work' });
    await expect(checklist.getByText('Where your repositories come from is set')).toBeVisible();
    await expect(checklist.getByText('Set the folder of your repositories')).toHaveCount(0);
  });

  test('Given an imported project, when the member loads more branches and saves one of the second page, then it is the base branch its form and its row show', async ({
    page,
  }) => {
    await new StackApi(page).importRepositories(['acme/service-31']);
    await page.reload();
    const detail = await chooseProject(page, 'service-31');

    await detail.getByRole('combobox', { name: 'Base branch' }).click();
    await expect(page.getByRole('option', { name: 'release/49' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'release/55' })).toHaveCount(0);
    await page.getByRole('option', { name: 'Load more branches' }).click();
    await expect(page.getByRole('option', { name: 'release/49' })).toBeVisible();
    // The last page: nothing more to load.
    await expect(page.getByRole('option', { name: 'Load more branches' })).toHaveCount(0);
    await page.getByRole('option', { name: 'release/55' }).click();
    await detail.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText('service-31 saved')).toBeVisible();
    // The row names its repository on the code host, owner and name, before its base branch.
    await expect(projectRowOf(page, 'service-31')).toContainText(
      'acme/service-31 · release/55 · chosen',
    );
    await page.reload();
    await expect(projectDetailOf(page).getByRole('combobox', { name: 'Base branch' })).toHaveText(
      /release\/55/,
    );
  });

  test('Given an imported project, when the member searches a branch by name, then the code host is asked for it and only the branches that match are offered', async ({
    page,
  }) => {
    await new StackApi(page).importRepositories(['acme/service-32']);
    await page.reload();
    const detail = await chooseProject(page, 'service-32');
    await detail.getByRole('combobox', { name: 'Base branch' }).click();

    await page.getByRole('combobox', { name: 'Search the branches by name' }).fill('release/58');

    await expect(page.getByRole('option', { name: 'release/58' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'release/49' })).toHaveCount(0);
    await expect(page.getByRole('option', { name: 'Load more branches' })).toHaveCount(0);
  });

  test('Given a save on its way, when the member changes the form again before it is answered, then what they changed stays in the form, to save or discard, and the API has what was saved', async ({
    page,
  }) => {
    await new StackApi(page).importRepositories(['acme/service-35']);
    await page.reload();
    const detail = await chooseProject(page, 'service-35');
    const follow = detail.getByRole('switch', { name: 'Follow comments' });
    const discard = detail.getByRole('button', { name: 'Discard' });
    await expect(follow).toBeChecked();
    // The save held on its way, as a slow API holds it.
    let letThrough = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      letThrough = resolve;
    });
    await page.route(/\/projects\/[^/]+$/, async (route) => {
      await (route.request().method() === 'PATCH' ? held : Promise.resolve());
      await route.continue();
    });

    await follow.click();
    await detail.getByRole('button', { name: 'Save' }).click();
    await follow.click();
    await expect(follow).toBeChecked();
    letThrough();

    await expect(page.getByText('service-35 saved')).toBeVisible();
    // The API has it off; the form keeps it on, a change of its own.
    await expect(discard).toBeEnabled();
    await expect(follow).toBeChecked();
    await discard.click();
    await expect(follow).not.toBeChecked();
    await expect(discard).toBeDisabled();
  });

  test('Given a change not saved, when the member chooses another project, then it asks first: Keep editing stays with the change, Discard goes to the other, the change gone — nothing changed there, Save and Discard wait for a change', async ({
    page,
  }) => {
    await new StackApi(page).importRepositories(['acme/service-33', 'acme/service-34']);
    await page.reload();
    const detail = await chooseProject(page, 'service-33');
    const follow = detail.getByRole('switch', { name: 'Follow comments' });
    await expect(follow).toBeChecked();
    await follow.click();

    await projectRowOf(page, 'service-34').getByRole('link').click();
    const ask = page.getByRole('alertdialog', { name: 'Discard your changes to service-33?' });
    await ask.getByRole('button', { name: 'Keep editing' }).click();
    await expect(detail.getByRole('heading', { name: 'service-33' })).toBeVisible();
    await expect(follow).not.toBeChecked();

    await projectRowOf(page, 'service-34').getByRole('link').click();
    await ask.getByRole('button', { name: 'Discard' }).click();

    await expect(detail.getByRole('heading', { name: 'service-34' })).toBeVisible();
    // The change discarded is nobody's: the other project opens as saved, nothing to discard nor
    // to save.
    await expect(detail.getByRole('switch', { name: 'Follow comments' })).toBeChecked();
    await expect(detail.getByRole('button', { name: 'Discard' })).toBeDisabled();
    await expect(detail.getByRole('button', { name: 'Save' })).toBeDisabled();
    await detail.getByRole('switch', { name: 'Follow comments' }).click();
    await expect(detail.getByRole('button', { name: 'Save' })).toBeEnabled();
    await detail.getByRole('button', { name: 'Discard' }).click();
    await expect(detail.getByRole('button', { name: 'Save' })).toBeDisabled();
    await projectRowOf(page, 'service-33').getByRole('link').click();
    await expect(detail.getByRole('heading', { name: 'service-33' })).toBeVisible();
    await expect(detail.getByRole('switch', { name: 'Follow comments' })).toBeChecked();
  });
});

// A code host with no credential, refused in its own words — the sentences said once for every
// provider, from its failure strategy (D196): the import reads Bitbucket, the first code host of the
// plug-ins, while no code host has a credential; a project of GitHub whose token was removed is
// refused when its branches are read. Every credential is given back after.
test.describe('Settings › Projects: a code host with no credential, refused in its words (D196)', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test.afterEach(async ({ page }) => {
    const api = new StackApi(page);
    await api.connectBitbucket();
    await api.connectGitHub();
    await api.connectGitLab();
  });

  test('Given no code host with a credential, when the member opens the import, then it says no code host has one — naming none — and its link opens a code host’s connector, never a tracker’s', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.withoutBitbucketCredential();
    await api.withoutGitHubCredential();
    await api.withoutGitLabCredential();
    await page.goto('/settings/projects');
    await page.getByRole('radio', { name: 'Your code host' }).click();

    await page.getByRole('button', { name: 'Import from the code host' }).click();
    const dialog = page.getByRole('dialog', { name: 'Import from the code host' });

    await expect(
      dialog.getByText(
        'No code host has a credential: add one to a code host on the Connectors page',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(dialog.getByText(/Bitbucket/)).toHaveCount(0);
    await dialog.getByRole('link', { name: 'Open Connectors' }).click();
    await expect(page).toHaveURL(/\/settings\/connectors\/.+/);
    // The first code host Connectors lists, where any code host's credential is added.
    await expect(
      connectorDetailOf(page).getByRole('heading', { name: 'Bitbucket', exact: true }),
    ).toBeVisible();
  });

  test('Given Bitbucket’s token refused at its last test and GitHub connected, when the member opens the import, then it lists GitHub’s repositories under its name, offers Bitbucket saying its test failed, and Bitbucket chosen says where to fix it (D229)', async ({
    page,
  }) => {
    // A token of this attempt's own: a revocation lasts as long as the stack.
    const revoked = `a-token-revoked-for-the-import-${Date.now()}`;
    const api = new StackApi(page);
    await api.withoutGitLabCredential();
    await api.connectGitHub();
    const bitbucket = await api.pointBitbucketAtFake();
    await api.write('PUT', `/connectors/${bitbucket.id}/credential`, {
      label: 'Bitbucket token',
      username: 'developer@acme.test',
      token: revoked,
    });
    await fakeVendors.revoke(revoked);
    const checked = await api.attempt('POST', `/connectors/${bitbucket.id}/check`, {});
    expect(checked.ok(), await checked.text()).toBe(true);
    expect(connectorViewSchema.parse(await checked.json()).status).toBe('error');
    await page.goto('/settings/projects');
    const fromCodeHost = page.getByRole('radio', { name: 'Your code host' });
    await expect(fromCodeHost).toBeVisible();
    await fromCodeHost.click();

    const openImport = page.getByRole('button', { name: 'Import from the code host' });
    await expect(openImport).toBeVisible();
    await openImport.click();
    const dialog = page.getByRole('dialog', { name: 'Import from the code host' });

    // Bitbucket comes first among the plug-ins: the import opens past it, on GitHub.
    await expect(dialog.getByRole('heading', { name: 'Repositories on GitHub' })).toBeVisible();
    await expect(dialog.getByRole('checkbox').first()).toBeVisible();
    const codeHost = dialog.getByRole('combobox', { name: 'Code host' });
    await expect(codeHost).toHaveValue('github');
    await expect(codeHost.getByRole('option')).toHaveText([
      'Bitbucket · its last test failed',
      'GitHub · working',
    ]);

    await codeHost.selectOption('bitbucket');
    await expect(dialog.getByRole('heading', { name: 'Repositories on Bitbucket' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Open Connectors' })).toBeVisible();
  });

  test('Given a project of GitHub whose token was removed, when the member opens its base branch, then it says GitHub has no token and where to add one', async ({
    page,
  }) => {
    const api = new StackApi(page);
    await api.connectGitHub();
    await api.importRepositories(['acme/ledger'], 'github');
    await api.withoutGitHubCredential();
    await page.goto('/settings/projects');
    const detail = await chooseProject(page, 'ledger');

    await detail.getByRole('combobox', { name: 'Base branch' }).click();

    await expect(
      page.getByText('GitHub has no token: add one on the Connectors page', { exact: true }),
    ).toBeVisible();
  });
});

// The member's folder, as their Runner names it: no disk is read, the Runner is faked.
const FOLDER = '/e2e/repos';

// A folder's clones, each read as its code host's repository by the one parser of a remote (D164): a
// clone on GitHub's SSH endpoint, as a member behind a firewall closing port 22 clones, and a
// GitLab project in a group named after GitHub's domain. Their names are this run's: the stack's
// database keeps the projects of the runs before (testing.md, Gotchas).
test.describe('Settings › Projects: the clones of a folder on their code host, read from their remote (D164)', () => {
  let runner: FakeRunner;

  test.beforeEach(async () => {
    await forgetDeveloperRunner();
    runner = await FakeRunner.start();
  });

  test.afterEach(async ({ page }) => {
    const api = new StackApi(page);
    await api.write('PUT', '/projects/source', { source: 'code_host' });
    await api.write('PATCH', '/workspace', { reposRoot: null });
    await runner.stop();
    await forgetDeveloperRunner();
  });

  test('Given a folder whose clones are on GitHub’s SSH endpoint and in a GitLab group named github.com, when its Runner lists it, then each is a project of its code host’s repository: GitHub’s by its owner and name, GitLab’s by its whole path', async ({
    page,
  }) => {
    const run = randomUUID().slice(0, 8);
    const onSshEndpoint = `wallet-${run}`;
    const inGroupNamedGitHub = `ledger-${run}`;
    await signIn(page);
    const api = new StackApi(page);
    const asked = await runner.askToPair('e2e-folder');
    await api.write('PUT', '/runners/mine', { code: asked.code });
    await runner.claim(asked);
    await api.write('PUT', '/projects/source', { source: 'folder' });
    await api.write('PATCH', '/workspace', { reposRoot: FOLDER });

    await runner.listFolder(
      {
        root: FOLDER,
        repositories: [
          {
            name: onSshEndpoint,
            path: `${FOLDER}/${onSshEndpoint}`,
            remoteUrl: `ssh://git@ssh.github.com:443/acme/${onSshEndpoint}.git`,
            baseBranch: 'main',
          },
          {
            name: inGroupNamedGitHub,
            path: `${FOLDER}/${inGroupNamedGitHub}`,
            remoteUrl: `git@gitlab.com:acme/github.com/${inGroupNamedGitHub}.git`,
            baseBranch: 'main',
          },
        ],
      },
      await api.organizationTenantId(),
    );
    await page.goto('/settings/projects');

    // Before D164, the first was on no code host and skipped, the second read as GitHub's
    // github.com/<name>: each is now its own code host's, its repository read whole.
    // Each is listed — a clone on no code host would be skipped, and fail here, not at a click.
    await expect(projectRowOf(page, onSshEndpoint)).toBeVisible();
    await expect(projectRowOf(page, inGroupNamedGitHub)).toBeVisible();
    // Its detail names its clone, its base branch and its code host's repository.
    const onGitHub = await chooseProject(page, onSshEndpoint);
    await expect(onGitHub).toContainText(
      `${FOLDER}/${onSshEndpoint} · main · acme/${onSshEndpoint}`,
    );
    const onGitLab = await chooseProject(page, inGroupNamedGitHub);
    await expect(onGitLab).toContainText(
      `${FOLDER}/${inGroupNamedGitHub} · main · acme/github.com/${inGroupNamedGitHub}`,
    );
  });
});

import { expect, test } from './support/answers';
import {
  removeBuilderTicket,
  START_WORKFLOW,
  startDetailOf,
  startRowOf,
  TICKET_PAGE,
} from './support/builder';
import { chooseProject } from './support/projects';
import { signIn, StackApi } from './support/stack-api';
// GitHub Issues as a project's Tickets: Configure names the field Issues repository, refuses two words
// in GitHub's words without repeating them; Start Workflow
// lists the fake's issue, not the epic with sub-issues, its key linked to its page on GitHub, and
// Start puts it in the Builder, the toast's Open going to its page; a Jira key refused as the
// Issues repository, an empty one read as the project's own repository, and a repository GitHub
// does not show named not read, failing no other (D134); one ticket read by two projects listed once, and
// a filter that reads none named with GitHub's word; a GitHub project and a Bitbucket one on Jira both
// listed, the Code host chosen in the sidebar listing only its tickets, in the URL.

const SHOP = 'acme/storefront';
const EPIC = 'acme/storefront#10';
const KEY = 'acme/storefront#12';
const CATALOG = 'acme/catalog';
const CATALOG_KEY = 'acme/catalog#3';
const PAYMENTS = 'acme/payments';
// A repository of the fake Bitbucket no other spec imports, its tickets the fake Jira's ACME-101.
const ON_BITBUCKET = 'acme/service-44';
const JIRA_KEY = 'ACME-101';

// GitHub Issues as a project's Tickets (D129): the fake GitHub's issues of acme/storefront with the
// label tillerly — an epic, #10, and a ticket under it, #12 —, read with the GitHub card's one token.
test.describe('GitHub Issues: a project’s tickets on GitHub, listed and started in the Builder', () => {
  test('Given a GitHub project whose Tickets are its own issues with a label, when the member configures it, then the field is its Issues repository; and on Start Workflow its issues are listed, the epic not, and the ticket under it, linked to its page on GitHub, starts', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitHub();
    const [shop] = await api.importRepositories([SHOP], 'github');
    await api.write('PATCH', `/projects/${shop.id}`, { enabled: true });
    await api.ticketsOnGitHub(shop.id, SHOP, 'tillerly');

    // The project's form names what GitHub's tickets are read in.
    await page.goto('/settings/projects');
    const project = await chooseProject(page, shop.name);
    const issuesRepository = project.getByRole('textbox', { name: 'Issues repository' });
    await expect(issuesRepository).toHaveValue(SHOP);
    await expect(project.getByText('Optional: only the tickets with this label.')).toBeVisible();

    // Two words are refused in GitHub's words, and the filter's sentence never repeats them.
    await issuesRepository.fill('acme storefront');
    await expect(project.getByText(/^The Builder lists the open tickets of/)).toHaveCount(0);
    const save = project.getByRole('button', { name: 'Save' });
    await expect(save).toBeEnabled();
    await save.click();
    await expect(
      project.getByText('Write the repository as owner/name, such as acme/shop.'),
    ).toBeVisible();
    await expect(issuesRepository).toBeFocused();
    await expect(project.getByText(/acme storefront/)).toHaveCount(0);
    await issuesRepository.fill(SHOP);
    await expect(
      project.getByText(`The Builder lists the open tickets of ${SHOP} labelled tillerly.`),
    ).toBeVisible();

    await page.goto(START_WORKFLOW);

    // An issue with sub-issues is an epic: not listed; the ticket under it is, and chosen, its
    // key links to its page on GitHub.
    await expect(startRowOf(page, KEY)).toBeVisible();
    await expect(startRowOf(page, EPIC)).toHaveCount(0);
    await startRowOf(page, KEY).click();
    const detail = startDetailOf(page);
    await expect(detail.getByRole('link', { name: KEY })).toHaveAttribute(
      'href',
      'https://github.com/acme/storefront/issues/12',
    );

    await detail.getByRole('button', { name: 'Start Workflow' }).click();

    await expect(
      page.getByText(`${KEY} is in the Builder: the planner reads it next`),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await page.waitForURL(TICKET_PAGE);
    await expect(page.getByText(shop.name).first()).toBeVisible();
  });

  test('Given a GitHub project whose Issues repository is left empty, and one naming a repository GitHub does not show, when the member saves and opens the Builder, then a Jira key is refused, the empty one reads its own issues, and only the other is named not read: neither fails the list', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitHub();
    const [catalog, payments] = await api.importRepositories([CATALOG, PAYMENTS], 'github');
    await api.write('PATCH', `/projects/${catalog.id}`, { enabled: true });
    await api.write('PATCH', `/projects/${payments.id}`, { enabled: true });
    await api.ticketsOnGitHub(catalog.id, CATALOG);
    await api.ticketsOnGitHub(payments.id, 'acme/gone');

    // A project key of Jira's is no repository: refused when it is saved, in the project's form.
    await page.goto('/settings/projects');
    const detail = await chooseProject(page, catalog.name);
    const repository = detail.getByRole('textbox', { name: 'Issues repository' });
    await expect(
      detail.getByText('owner/name. Empty: the issues of this repository.'),
    ).toBeVisible();
    await repository.fill('KL');
    await detail.getByRole('button', { name: 'Save' }).click();
    await expect(detail.getByText(/KL is not a project of the tracker/)).toBeVisible();

    // Left empty, it is the project's own repository: the form shows it once saved.
    await repository.fill('');
    await detail.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(`${catalog.name} saved`)).toBeVisible();
    await expect(repository).toHaveValue(CATALOG);

    await page.goto(START_WORKFLOW);

    await expect(startRowOf(page, CATALOG_KEY)).toBeVisible();
    await expect(
      page.getByText(`Not read: ${payments.name}. Its tracker could not read its project`, {
        exact: false,
      }),
    ).toBeVisible();
    await expect(page.getByText('The tickets on', { exact: false })).toHaveCount(0);
  });

  test('Given two GitHub projects whose Tickets read one repository, and one whose label reads none of its own, when Start Workflow opens, then the ticket is listed once, and the last is named with what GitHub reads tickets in', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitHub();
    const [catalog, payments, shop] = await api.importRepositories(
      [CATALOG, PAYMENTS, SHOP],
      'github',
    );
    for (const project of [catalog, payments, shop]) {
      await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    }
    await api.ticketsOnGitHub(catalog.id, CATALOG);
    // The payments' Tickets read the catalog's issues: one search each, one ticket.
    await api.ticketsOnGitHub(payments.id, CATALOG);
    await api.ticketsOnGitHub(shop.id, SHOP, 'no-issue-has-it');

    await page.goto(START_WORKFLOW);

    await expect(startRowOf(page, CATALOG_KEY)).toHaveCount(1);
    // Other specs' projects whose filters read none may share its notice: one sentence per field.
    const readsNone = page.getByText(new RegExp(`^No ticket read for .*\\b${shop.name}\\b`));
    await expect(readsNone).toBeVisible();
    await expect(readsNone).toContainText(/Check (its|the) Issues repository/);
    await expect(readsNone).not.toContainText('project key');
  });

  test('Given a project on GitHub with its issues and one on Bitbucket with its tickets on Jira, when Start Workflow opens, then both are listed; and a code host chosen in the sidebar lists only the tickets of its repositories, the choice in the URL', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectGitHub();
    await api.connectBitbucket();
    await api.connectJira();
    const [catalog] = await api.importRepositories([CATALOG], 'github');
    const [onBitbucket] = await api.importRepositories([ON_BITBUCKET]);
    for (const project of [catalog, onBitbucket]) {
      await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    }
    await api.ticketsOnGitHub(catalog.id, CATALOG);
    await api.ticketsOnJira(onBitbucket.id, 'ACME', 'team-acme');

    // Every ticket of every site, whoever it is assigned to. The Jira ticket out of the
    // Builder, where builder.spec may have started it: in it, it is not listed.
    await removeBuilderTicket(JIRA_KEY);
    await page.goto(START_WORKFLOW);
    await expect(startRowOf(page, CATALOG_KEY)).toBeVisible();
    await expect(startRowOf(page, JIRA_KEY)).toHaveCount(1);

    // The code host, in the sidebar: one at a time, in the URL.
    const codeHost = page
      .getByRole('navigation', { name: 'Filters' })
      .getByRole('group', { name: 'Code host' });
    await codeHost.getByRole('button', { name: 'GitHub', exact: true }).click();
    await expect(page).toHaveURL(/codeHost=github/);
    await expect(codeHost.getByRole('button', { name: 'GitHub', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(startRowOf(page, CATALOG_KEY)).toBeVisible();
    await expect(startRowOf(page, JIRA_KEY)).toHaveCount(0);

    await codeHost.getByRole('button', { name: 'Bitbucket', exact: true }).click();
    await expect(startRowOf(page, JIRA_KEY)).toHaveCount(1);
    await expect(startRowOf(page, CATALOG_KEY)).toHaveCount(0);
  });
});

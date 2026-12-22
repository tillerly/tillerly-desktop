import type {
  ImportBody,
  ProjectsSourceBody,
  UpdateProjectBody,
  BranchesView,
  ImportablePage,
  ImportableRepositoryView,
  ImportResult,
  ProjectView,
  ScanView,
  TicketsConnectionView,
} from '@tillerly/contracts/projects/projects.types';
import type {
  UpdateWorkspaceBody,
  WorkspaceSettings,
} from '@tillerly/contracts/settings/settings.types';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SLOW_MS } from '@/lib/query/cadences';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { myRunnerView, runnerView } from '@/mocks/fixtures/runner';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { FirstProjectRedirect } from './components/FirstProjectRedirect';
import { PROJECT_ROUTE, PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { ProjectsPage } from './ProjectsPage';
import {
  ATLASSIAN_DOCS,
  DATADOG_LOGS,
  JIRA_TICKETS,
  projectView,
  ROLE_CONNECTORS,
} from '@/mocks/fixtures/workspace';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';

// The Projects page through the DOM, at its two routes, with MSW typed by the contract (jsdom's
// window narrow: the detail a sheet): the rows with their base branch, connectors by role and what
// needs the member, the redirect to the first project, no repository, the reads failing and a
// failed poll; the project chosen and its form — saved whole, discarded, kept by a closed sheet and
// asked before leaving, a base branch chosen from a later page, a field or the API refusing —; the
// folder saved and listed by the member's Runner, its answer awaited, landed, failed or never
// given; where the projects come from, and the import from one code host or another, its search and
// its refusal.
const STALE = 'Could not refresh: what is shown may not be current.';
const INTERNAL_ERROR = { code: 'INTERNAL', message: 'Internal error' };

// A member's settings: their projects from their folder unless a test says otherwise.
const settingsOf = (
  projectsSource: ProjectsSource = 'folder',
  reposRoot: string | null = '/Users/you/projects',
): WorkspaceSettings => ({ reposRoot, projectsSource });

const SETTINGS = settingsOf();
const ON_CODE_HOST = settingsOf('code_host');

// The tickets of the Payments team on the built-in Jira, with this label.
const jiraTickets = (label: string | null): TicketsConnectionView => ({
  connectorId: JIRA_TICKETS.connectorId,
  connectorKey: JIRA_TICKETS.connectorKey,
  name: JIRA_TICKETS.name,
  tracker: JIRA_TICKETS.tracker,
  siteUrl: JIRA_TICKETS.siteUrl,
  ticketUrlTemplate: JIRA_TICKETS.ticketUrlTemplate,
  projectKey: JIRA_TICKETS.projectKey,
  label,
});

// Everything chosen, its triage every 4 hours, and the base branch its member chose, if any.
const checkoutOf = (
  chosenBaseBranch: string | null = null,
  tickets: TicketsConnectionView = jiraTickets('checkout'),
): ProjectView =>
  projectView({
    chosenBaseBranch,
    baseBranch: chosenBaseBranch ?? 'develop',
    connectors: { tickets, documentation: ATLASSIAN_DOCS, logs: DATADOG_LOGS },
    triage: { everyHours: 4, maxWindowHours: 24, nextRunAt: null, lastRunAt: null, active: null },
  });

const CHECKOUT = checkoutOf();

// Enabled, and read by nobody unless given its tickets.
const workerOf = (tickets: TicketsConnectionView | null = null): ProjectView =>
  projectView({
    id: 'project-worker',
    name: 'acme-worker',
    path: '/Users/you/projects/acme-worker',
    codeHostRepo: null,
    baseBranch: null,
    connectors: { tickets, documentation: null, logs: null },
  });

const WORKER = workerOf();

// Disabled, and gone from the folder unless said otherwise.
const merchantOf = (present = false): ProjectView =>
  projectView({
    id: 'project-merchant',
    name: 'acme-merchant-portal',
    path: '/Users/you/projects/acme-merchant-portal',
    enabled: false,
    present,
  });

const PROJECTS = [CHECKOUT, WORKER, merchantOf()];

// A listing of the folder: none since the API started, unless awaited or unanswered.
const scanOf = (answer: ScanView['answer'] = 'none'): ScanView => ({
  answer,
  answeredAt: null,
  result: null,
  failure: null,
});

const NO_SCAN = scanOf();

// A listing the member's Runner answered, awaited again when said.
const scanAnswered = (
  { result, failure }: Pick<ScanView, 'result' | 'failure'>,
  answer: ScanView['answer'] = 'none',
): ScanView => ({ answer, answeredAt: new Date().toISOString(), result, failure });

// Scan asked of the member's Runner, which answers with this listing: the API takes the ask (202),
// and the page reads the listing it answered.
const scanAnswering = (listing: ScanView, asked: () => void = () => undefined) => {
  let view = NO_SCAN;
  server.use(
    http.post(apiUrl('/projects/scan'), () => {
      asked();
      view = listing;
      return new HttpResponse(null, { status: 202 });
    }),
    http.get(apiUrl('/projects/scan'), () => HttpResponse.json(view)),
  );
};

const answer = (
  projects: ProjectView[] = PROJECTS,
  connectors: ConnectorView[] = ROLE_CONNECTORS,
) =>
  server.use(
    get('/workspace', SETTINGS),
    get('/projects', projects),
    get('/connectors', connectors),
    get<ScanView>('/projects/scan', NO_SCAN),
    // The member's Runner is online unless a test says otherwise: it lists the folder.
    get<MyRunnerView>('/runners/mine', myRunnerView()),
  );

// The project of the URL, as the router gives it to the page.
const ProjectRoute = () => {
  const { id = null } = useParams();
  return <ProjectsPage id={id} />;
};

// The page of the first project, where Projects goes (FirstProjectRedirect).
const FIRST = '/settings/projects/project-checkout';

// The page as the app renders it, at its two routes: the tooltips of the shell, and its toasts.
const openPage = (route: string = FIRST) =>
  renderRoutes(
    [
      {
        path: PROJECTS_PATH,
        element: (
          <TooltipProvider>
            <FirstProjectRedirect />
            <Toaster />
          </TooltipProvider>
        ),
      },
      {
        path: PROJECT_ROUTE,
        element: (
          <TooltipProvider>
            <ProjectRoute />
            <Toaster />
          </TooltipProvider>
        ),
      },
    ],
    route,
  );

// The row of one repository, found by its name; hidden behind the detail's sheet once it is open.
const rowOf = (name: string): Promise<HTMLElement> =>
  screen.findByRole('listitem', { name, hidden: true });

// The detail of a repository: its row chosen, which opens the sheet of a narrow window (jsdom's).
const configure = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(within(await rowOf(name)).getByRole('link', { hidden: true }));
  return screen.findByRole('dialog', { name: 'Project' });
};

// A group of the project's form, by its legend.
const groupOf = (detail: HTMLElement, legend: string): HTMLElement =>
  within(detail).getByRole('group', { name: legend });

const optionsOf = (select: HTMLElement): string[] =>
  Array.from((select as HTMLSelectElement).options).map((option) => option.text);

afterEach(() => {
  vi.useRealTimers();
});

describe('ProjectsPage', () => {
  test('Given the repositories, when the page opens, then it goes to the first, each row says its base branch and its connectors by role, and an enabled one read by nobody is marked as needing the member', async () => {
    answer();

    const { router } = openPage(PROJECTS_PATH);

    await waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant(FIRST)));
    const checkout = await rowOf('acme-loan-checkout-web');
    expect(checkout.textContent).toBe(
      'acme-loan-checkout-webacme/acme-loan-checkout-web · develop · defaultTicketsJira · PAYX · checkoutDocumentationAtlassian · ADRs · Domain modelLogsDatadog',
    );
    expect(within(checkout).getByRole('link').getAttribute('aria-current')).toBe('page');
    const worker = await rowOf('acme-worker');
    expect(within(worker).getByText('Choose where its tickets are')).toBeTruthy();
    expect(worker.querySelector('[data-glyph="needs-you"]')).not.toBeNull();
    expect(within(worker).getAllByText('Not set')).toHaveLength(2);
    expect(checkout.querySelector('[data-glyph]')).toBeNull();
    const merchant = await rowOf('acme-merchant-portal');
    expect(within(merchant).getByText(/ · Not in your folder$/)).toBeTruthy();
    expect(
      within(merchant)
        .getByRole('switch', { name: 'Enable acme-merchant-portal' })
        .hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByText('2 enabled of 3')).toBeTruthy();
    expect(screen.getByText(/The agents work only on enabled projects/)).toBeTruthy();
  });

  test('Given a URL naming a project that is not listed, when the page opens, then it goes to the first: no form configures a project under another one’s URL', async () => {
    answer();

    const { router } = openPage('/settings/projects/project-gone');

    await waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant(FIRST)));
    expect(await rowOf('acme-loan-checkout-web')).toBeTruthy();
  });

  test('Given no repository in the folder, when the page opens, then the list says how to fill it, and the detail that there is no project', async () => {
    const user = userEvent.setup();
    answer([]);

    const { router } = openPage(PROJECTS_PATH);

    expect(await screen.findByText('No repositories yet')).toBeTruthy();
    expect(
      screen.getByText('Put your repositories in the folder above, or choose another one.'),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe(pageInTenant(PROJECTS_PATH));
    await user.click(screen.getByRole('button', { name: 'Details' }));
    expect(
      within(await screen.findByRole('dialog', { name: 'Project' })).getByText('No project yet.'),
    ).toBeTruthy();
  });

  test('Given the API failing, when the page opens, then it says what failed, twice, and shows no folder and no repository', async () => {
    server.use(
      http.get(apiUrl('/workspace'), () => refusal(500, INTERNAL_ERROR)),
      http.get(apiUrl('/projects'), () => refusal(500, INTERNAL_ERROR)),
    );

    openPage();

    await waitFor(() =>
      expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
        'Internal error',
        'Internal error',
      ]),
    );
    expect(screen.queryByLabelText('Repositories folder')).toBeNull();
    expect(screen.queryByText('No repositories yet')).toBeNull();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  test('Given the repositories on screen, when a refresh fails, then they stay, with one line saying they may not be current', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    answer();
    openPage();
    await rowOf('acme-loan-checkout-web');

    server.use(http.get(apiUrl('/projects'), () => refusal(500, INTERNAL_ERROR)));
    await vi.advanceTimersByTimeAsync(SLOW_MS);

    expect(await screen.findByText(STALE)).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'acme-loan-checkout-web' })).toBeTruthy();
  });

  test('Given a repository, when it is chosen, then its state, its name and what git told of it head the detail, each role lists only its integrated connectors in its group, and the filter is said in words', async () => {
    const user = userEvent.setup();
    answer();
    openPage();

    const detail = await configure(user, 'acme-loan-checkout-web');

    expect(within(detail).getByText('Enabled · present in your folder')).toBeTruthy();
    expect(within(detail).getByRole('heading', { name: 'acme-loan-checkout-web' })).toBeTruthy();
    expect(
      within(detail).getByText(
        '/Users/you/projects/acme-loan-checkout-web · develop · acme/acme-loan-checkout-web',
      ),
    ).toBeTruthy();
    const tickets = groupOf(detail, 'Tickets');
    expect(optionsOf(await within(tickets).findByLabelText('Connector'))).toEqual([
      'None',
      'Jira · acme.atlassian.net (no credential)',
      'Jira Lending · lending.atlassian.net (no credential)',
    ]);
    expect(optionsOf(within(groupOf(detail, 'Documentation')).getByLabelText('Connector'))).toEqual(
      ['None', 'Atlassian'],
    );
    const logs = groupOf(detail, 'Logs and git');
    expect(optionsOf(within(logs).getByLabelText('Logs connector'))).toEqual(['None', 'Datadog']);
    expect(within(logs).getByRole('combobox', { name: 'Base branch' })).toBeTruthy();
    expect(within(detail).queryByText('Team notes')).toBeNull();
    expect(
      within(tickets).getByText('The Builder lists the open tickets of PAYX labelled checkout.'),
    ).toBeTruthy();
  });

  test('Given two enabled repositories reading the same project key without a label, when the page opens, then their rows are marked, and the detail names the other until a label is typed', async () => {
    const user = userEvent.setup();
    const unlabelled = jiraTickets(null);
    answer([checkoutOf(null, unlabelled), workerOf(unlabelled)]);
    openPage();

    const worker = await rowOf('acme-worker');
    expect(within(worker).getByText('Jira · PAYX · every ticket: add a label')).toBeTruthy();
    expect(worker.querySelector('[data-glyph="needs-you"]')).not.toBeNull();
    const detail = await configure(user, 'acme-loan-checkout-web');
    within(detail).getByText('It reads the tickets of other projects');
    within(detail).getByText(
      'Without a label it reads every ticket of PAYX, those of acme-worker too: the Builder lists them all under this repository and offers it first for each. Add the label that marks the work of this repository.',
    );

    await user.type(within(detail).getByLabelText('Label'), 'checkout');

    expect(within(detail).queryByText('It reads the tickets of other projects')).toBeNull();
  });

  test('Given a configuration changed, when it is saved, then the connectors by role, the documentation’s pages and the comments are sent together, the page says so, and the form stays, nothing left to discard', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    answer();
    server.use(
      http.patch(apiUrl('/projects/project-worker'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(WORKER);
      }),
    );
    openPage();
    const detail = await configure(user, 'acme-worker');
    const discard = within(detail).getByRole('button', { name: 'Discard' });
    const save = within(detail).getByRole('button', { name: 'Save' });
    expect(discard.hasAttribute('disabled')).toBe(true);
    expect(save.hasAttribute('disabled')).toBe(true);

    // when
    await user.selectOptions(
      await within(groupOf(detail, 'Tickets')).findByLabelText('Connector'),
      'connector-jira-lending',
    );
    expect(discard.hasAttribute('disabled')).toBe(false);
    expect(save.hasAttribute('disabled')).toBe(false);
    await user.type(within(detail).getByLabelText('Project key'), ' LEND ');
    // The pages are asked only once a Documentation connector is chosen.
    expect(within(detail).queryByLabelText('ADRs')).toBeNull();
    await user.selectOptions(
      within(groupOf(detail, 'Documentation')).getByLabelText('Connector'),
      'connector-atlassian',
    );
    await user.type(
      within(detail).getByLabelText('ADRs'),
      'https://acme.atlassian.net/wiki/spaces/ENG/pages/42',
    );
    await user.selectOptions(within(detail).getByLabelText('Logs connector'), 'connector-datadog');
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    // then
    expect(await screen.findByText('acme-worker saved')).toBeTruthy();
    expect(sent).toEqual({
      chosenBaseBranch: null,
      connectors: {
        tickets: { connectorId: 'connector-jira-lending', projectKey: 'LEND', label: null },
        documentation: {
          connectorId: 'connector-atlassian',
          adrLocation: 'https://acme.atlassian.net/wiki/spaces/ENG/pages/42',
          domainLocation: null,
        },
        logs: { connectorId: 'connector-datadog' },
      },
      followComments: true,
    } satisfies UpdateProjectBody);
    expect(screen.getByRole('dialog', { name: 'Project' })).toBeTruthy();
    await waitFor(() => expect(discard.hasAttribute('disabled')).toBe(true));
  });

  test('Given a configuration changed, when it is discarded, then the form says what is saved again, and nothing is sent', async () => {
    const user = userEvent.setup();
    const patch = vi.fn();
    answer();
    server.use(
      http.patch(apiUrl('/projects/project-checkout'), () => {
        patch();
        return HttpResponse.json(CHECKOUT);
      }),
    );
    openPage();
    const detail = await configure(user, 'acme-loan-checkout-web');
    const label = await within(detail).findByLabelText('Label');

    await user.type(label, '-web');
    await user.click(within(detail).getByLabelText('Follow comments'));
    await user.click(within(detail).getByRole('button', { name: 'Discard' }));

    expect((label as HTMLInputElement).value).toBe('checkout');
    expect(within(detail).getByLabelText('Follow comments').getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(patch).not.toHaveBeenCalled();
  });

  test('Given a configuration changed, when the sheet is closed and another repository chosen, then the change is kept until the member answers: Keep editing stays, Discard goes to the other, its form as saved', async () => {
    // given
    const user = userEvent.setup();
    answer();
    const { router } = openPage();
    let detail = await configure(user, 'acme-loan-checkout-web');
    await user.type(await within(detail).findByLabelText('Label'), '-web');

    // when: the sheet closed and opened again
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull());
    detail = await configure(user, 'acme-loan-checkout-web');

    // then
    expect((await within(detail).findByLabelText('Label')).getAttribute('value')).toBe(
      'checkout-web',
    );

    // when: another repository chosen
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull());
    await user.click(within(await rowOf('acme-worker')).getByRole('link'));

    // then
    const ask = await screen.findByRole('alertdialog', {
      name: 'Discard your changes to acme-loan-checkout-web?',
    });
    await user.click(within(ask).getByRole('button', { name: 'Keep editing' }));
    expect(router.state.location.pathname).toBe(pageInTenant(FIRST));

    // when
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull());
    await user.click(within(await rowOf('acme-worker')).getByRole('link'));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard' }),
    );

    // then
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        pageInTenant('/settings/projects/project-worker'),
      ),
    );
    detail = await screen.findByRole('dialog', { name: 'Project' });
    expect(within(detail).getByRole('heading', { name: 'acme-worker' })).toBeTruthy();
    expect(
      ((await within(groupOf(detail, 'Tickets')).findByLabelText('Connector')) as HTMLSelectElement)
        .value,
    ).toBe('');
    // The change discarded is nobody's: the other repository opens as saved, nothing to discard.
    expect(within(detail).getByRole('button', { name: 'Discard' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  test('Given a repository whose default branch is not the one its work starts from, when a branch of its code host is chosen and saved, then it is sent and shown as chosen, and following the default branch again sends none', async () => {
    // given
    const user = userEvent.setup();
    const sent: UpdateProjectBody[] = [];
    const searches: string[] = [];
    let checkout = CHECKOUT;
    answer();
    server.use(
      http.get(apiUrl('/projects'), () => HttpResponse.json([checkout, WORKER])),
      http.get(apiUrl('/projects/project-checkout/branches'), ({ request }) => {
        const params = new URL(request.url).searchParams;
        const cursor = params.get('cursor');
        searches.push(`${params.get('query') ?? ''}@${cursor ?? 'first'}`);
        // The cursor is the API's, opaque: the dashboard sends back the one it was given.
        return HttpResponse.json<BranchesView>(
          cursor === 'after-develop'
            ? {
                branches: [{ name: 'release/9', committedOn: null, pullRequestId: null }],
                nextCursor: null,
              }
            : {
                branches: [
                  { name: 'master', committedOn: '2026-11-02T09:00:00Z', pullRequestId: null },
                  { name: 'develop', committedOn: null, pullRequestId: null },
                ],
                nextCursor: 'after-develop',
              },
        );
      }),
      http.patch(apiUrl('/projects/project-checkout'), async ({ request }) => {
        const body = (await request.json()) as UpdateProjectBody;
        sent.push(body);
        checkout = checkoutOf(body.chosenBaseBranch ?? null);
        return HttpResponse.json(checkout);
      }),
    );
    openPage();
    const detail = await configure(user, 'acme-loan-checkout-web');
    const picker = await within(detail).findByRole('combobox', { name: 'Base branch' });
    expect(picker.textContent).toBe('Default branch (develop)');
    expect(searches).toEqual([]);

    // when
    await user.click(picker);
    await screen.findByRole('option', { name: 'master' });
    await user.click(screen.getByRole('option', { name: 'Load more branches' }));
    const release = await screen.findByRole('option', { name: 'release/9' });

    // then: the first page stays, the next one follows it, and the last one offers no more
    expect(screen.getByRole('option', { name: 'master' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Load more branches' })).toBeNull();

    // when
    await user.click(release);

    // then
    expect(searches).toEqual(['@first', '@after-develop']);
    expect(picker.textContent).toBe('release/9');
    await user.click(within(detail).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ chosenBaseBranch: 'release/9' });
    expect(await screen.findByText(/ · release\/9 · chosen$/)).toBeTruthy();

    // when
    await user.click(within(detail).getByRole('combobox', { name: 'Base branch' }));
    await user.click(await screen.findByRole('option', { name: 'Follow the default branch' }));
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    // then
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ chosenBaseBranch: null });
  });

  test('Given a tickets connector with a project key of two words, when it is saved, then nothing is sent, the field says what the tracker needs, focused, and no sentence repeats the key', async () => {
    const user = userEvent.setup();
    const patch = vi.fn();
    answer();
    server.use(
      http.patch(apiUrl('/projects/project-worker'), () => {
        patch();
        return HttpResponse.json(WORKER);
      }),
    );
    openPage();
    const detail = await configure(user, 'acme-worker');

    await user.selectOptions(
      await within(groupOf(detail, 'Tickets')).findByLabelText('Connector'),
      'connector-jira',
    );
    await user.type(within(detail).getByLabelText('Project key'), 'PA YX');
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    expect(
      within(detail).getByText('Write the project’s key as one word, such as PAYX.'),
    ).toBeTruthy();
    expect(within(detail).queryByText(/PA YX/)).toBeNull();
    expect(document.activeElement).toBe(within(detail).getByLabelText('Project key'));
    expect(patch).not.toHaveBeenCalled();
  });

  test('Given a connector that does not fill the role, when it is saved, then the refusal is said in the detail, which keeps what was typed, until a field is edited', async () => {
    const user = userEvent.setup();
    answer();
    server.use(
      http.patch(apiUrl('/projects/project-checkout'), () =>
        refusal(400, {
          code: 'TRIAGE_NEEDS_LOGS',
          message:
            'acme-loan-checkout-web has no Logs connector: choose one before turning its triage on',
        }),
      ),
    );
    openPage();
    const detail = await configure(user, 'acme-loan-checkout-web');

    await user.type(await within(detail).findByLabelText('Label'), '-web');
    await user.click(within(detail).getByRole('button', { name: 'Save' }));

    expect(
      await within(detail).findByText(
        'acme-loan-checkout-web has no Logs connector: choose one before turning its triage on',
      ),
    ).toBeTruthy();
    expect((within(detail).getByLabelText('Label') as HTMLInputElement).value).toBe('checkout-web');
    await user.type(within(detail).getByLabelText('Label'), 's');
    expect(
      within(detail).queryByText(
        'acme-loan-checkout-web has no Logs connector: choose one before turning its triage on',
      ),
    ).toBeNull();
  });

  test('Given a new folder, when it is saved and listed, then the folder is sent first, then the member’s Runner is asked, and what it found is said', async () => {
    // given
    const user = userEvent.setup();
    const sent: UpdateWorkspaceBody[] = [];
    answer();
    server.use(
      http.patch(apiUrl('/workspace'), async ({ request }) => {
        sent.push((await request.json()) as UpdateWorkspaceBody);
        return HttpResponse.json(SETTINGS);
      }),
    );
    scanAnswering(
      scanAnswered({
        result: { root: '/Users/you/code', found: 12, added: 2, missing: 1, skipped: 0 },
        failure: null,
      }),
    );
    openPage();
    const folder = await screen.findByLabelText('Repositories folder');

    // when
    await user.clear(folder);
    await user.type(folder, ' /Users/you/code ');
    await user.click(screen.getByRole('button', { name: 'Save and list repositories' }));

    // then
    expect(
      await screen.findByText(
        'Found 12 repositories in /Users/you/code: 2 new, 1 no longer there.',
      ),
    ).toBeTruthy();
    expect(sent).toEqual([{ reposRoot: '/Users/you/code' }]);
  });

  test('Given a listing awaited, when the Runner’s answer lands, then what it found is said and the projects it saved are read again', async () => {
    // given: the Runner answers after the page's first read of the listing
    let listingReads = 0;
    let projectReads = 0;
    answer();
    server.use(
      http.get(apiUrl('/projects'), () => {
        projectReads += 1;
        return HttpResponse.json(projectReads === 1 ? [CHECKOUT] : PROJECTS);
      }),
      http.get(apiUrl('/projects/scan'), () => {
        listingReads += 1;
        return HttpResponse.json<ScanView>(
          listingReads === 1
            ? scanOf('waiting')
            : scanAnswered({
                result: {
                  root: '/Users/you/projects',
                  found: 3,
                  added: 2,
                  missing: 0,
                  skipped: 0,
                },
                failure: null,
              }),
        );
      }),
    );

    // when
    openPage();

    // then
    expect(
      await screen.findByText(
        'Found 3 repositories in /Users/you/projects: 2 new.',
        {},
        { timeout: 5_000 },
      ),
    ).toBeTruthy();
    expect(await rowOf(WORKER.name)).toBeTruthy();
  });

  test('Given a folder that is not one, when the Runner lists it, then why it could not is said under the folder', async () => {
    const user = userEvent.setup();
    answer();
    server.use(http.patch(apiUrl('/workspace'), () => HttpResponse.json(SETTINGS)));
    scanAnswering(scanAnswered({ result: null, failure: '/Users/you/projets is not a folder' }));
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Save and list repositories' }));

    expect(await screen.findByText('/Users/you/projets is not a folder')).toBeTruthy();
  });

  test('Given the member’s Runner not connected, when the folder is saved, then it is saved, the Runner is not asked, and the note says why it is not listed', async () => {
    const user = userEvent.setup();
    const sent: UpdateWorkspaceBody[] = [];
    const asked = vi.fn();
    answer();
    server.use(
      get<MyRunnerView>(
        '/runners/mine',
        myRunnerView(runnerView({ online: false, state: 'offline' })),
      ),
      http.patch(apiUrl('/workspace'), async ({ request }) => {
        sent.push((await request.json()) as UpdateWorkspaceBody);
        return HttpResponse.json(SETTINGS);
      }),
    );
    scanAnswering(NO_SCAN, asked);
    openPage();

    await user.click(await screen.findByRole('button', { name: 'Save and list repositories' }));

    await waitFor(() => expect(sent).toEqual([{ reposRoot: '/Users/you/projects' }]));
    expect(
      screen.getByText(
        'Your machine is not connected: open Tillerly Desktop on it to list the folder.',
      ),
    ).toBeTruthy();
    expect(asked).not.toHaveBeenCalled();
  });

  test('Given the folder field emptied, when Save and list is pressed, then the folder is unset and the Runner is not asked: there is nothing to list', async () => {
    const user = userEvent.setup();
    const sent: UpdateWorkspaceBody[] = [];
    const asked = vi.fn();
    answer();
    server.use(
      http.patch(apiUrl('/workspace'), async ({ request }) => {
        sent.push((await request.json()) as UpdateWorkspaceBody);
        return HttpResponse.json(settingsOf('folder', null));
      }),
    );
    scanAnswering(NO_SCAN, asked);
    openPage();

    await user.clear(await screen.findByLabelText('Repositories folder'));
    await user.click(screen.getByRole('button', { name: 'Save and list repositories' }));

    await waitFor(() => expect(sent).toEqual([{ reposRoot: null }]));
    expect(asked).not.toHaveBeenCalled();
  });

  test('Given the last listing failed, when a new one is awaited, then its failure is not said as the answer to the new one', async () => {
    answer();
    server.use(
      get<ScanView>(
        '/projects/scan',
        scanAnswered({ result: null, failure: '/Users/you/projets is not a folder' }, 'waiting'),
      ),
    );
    openPage();

    // The button spins: the listing is read, and awaited.
    const button = await screen.findByRole('button', { name: 'Save and list repositories' });
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('true'));
    expect(screen.queryByText('/Users/you/projets is not a folder')).toBeNull();
  });

  test('Given a listing the Runner never answered, when the page reads it, then it says the Runner did not answer', async () => {
    answer();
    server.use(get<ScanView>('/projects/scan', scanOf('silent')));
    openPage();

    expect(await screen.findByText('Your machine did not answer: try again.')).toBeTruthy();
  });

  test('Given a repository that left the folder meanwhile, when it is enabled, then only enabled is sent and the refusal is said in its row', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    // Still in the folder when the page read it.
    answer([CHECKOUT, WORKER, merchantOf(true)]);
    server.use(
      http.patch(apiUrl('/projects/project-merchant'), async ({ request }) => {
        sent = await request.json();
        return refusal(400, {
          code: 'PROJECT_MISSING',
          message: 'acme-merchant-portal is no longer in the repositories folder',
        });
      }),
    );
    openPage();
    const merchant = await rowOf('acme-merchant-portal');

    // when
    await user.click(within(merchant).getByRole('switch', { name: 'Enable acme-merchant-portal' }));

    // then
    expect(
      await within(merchant).findByText(
        'acme-merchant-portal is no longer in the repositories folder',
      ),
    ).toBeTruthy();
    expect(sent).toEqual({ enabled: true } satisfies UpdateProjectBody);
    expect(
      within(await rowOf('acme-loan-checkout-web')).queryByText(
        'acme-merchant-portal is no longer in the repositories folder',
      ),
    ).toBeNull();
  });
});

// A repository of the member's code host, as the import dialog lists it.
const importable = (name: string, projectId: string | null = null): ImportableRepositoryView => ({
  slug: `acme/${name}`,
  name,
  mainBranch: 'main',
  updatedOn: '2026-10-09T10:00:00Z',
  projectId,
});

// The code hosts a member may import from.
const BITBUCKET = { key: 'bitbucket', name: 'Bitbucket', state: 'working' } as const;
const FAILING_GITHUB = { key: 'github', name: 'GitHub', state: 'failing' } as const;

// A page of a member with a credential on Bitbucket only, the one read.
const onBitbucket = (
  repositories: ImportableRepositoryView[],
  nextCursor: string | null,
): ImportablePage => ({ codeHost: 'bitbucket', codeHosts: [BITBUCKET], repositories, nextCursor });

// The import dialog, opened.
const openImport = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Import from the code host' }));
  return screen.findByRole('dialog', { name: 'Import from the code host' });
};

describe("ProjectsPage: where the member's projects come from", () => {
  test('Given a member of the folder, when they choose their code host, then the choice is sent, and the import is offered with the Runner cloning the projects itself, with no folder (D83)', async () => {
    // given
    const user = userEvent.setup();
    const sent: ProjectsSourceBody[] = [];
    let settings = SETTINGS;
    answer([]);
    server.use(
      http.get(apiUrl('/workspace'), () => HttpResponse.json(settings)),
      http.put(apiUrl('/projects/source'), async ({ request }) => {
        sent.push((await request.json()) as ProjectsSourceBody);
        settings = ON_CODE_HOST;
        return HttpResponse.json(settings);
      }),
    );
    openPage();
    expect(await screen.findByRole('button', { name: 'Save and list repositories' })).toBeTruthy();
    expect(
      screen.getByText(
        'One or the other, never a mix. Switching keeps your configuration: the projects you imported from the code host show again as you left them.',
      ),
    ).toBeTruthy();

    // when
    await user.click(screen.getByRole('radio', { name: 'Your code host' }));

    // then
    expect(await screen.findByRole('button', { name: 'Import from the code host' })).toBeTruthy();
    expect(sent).toEqual([{ source: 'code_host' }]);
    expect(
      screen.getByText(
        'Your machine clones them in a folder of its own, and fetches them before each session.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Repositories folder' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save and list repositories' })).toBeNull();
    expect(await screen.findByText('Import them from your code host above.')).toBeTruthy();
  });

  test('Given a member of the code host with a folder, when they choose their folder, then their Runner lists it at once', async () => {
    // given
    const user = userEvent.setup();
    let settings = ON_CODE_HOST;
    const asked = vi.fn();
    answer([]);
    server.use(
      http.get(apiUrl('/workspace'), () => HttpResponse.json(settings)),
      http.put(apiUrl('/projects/source'), () => {
        settings = SETTINGS;
        return HttpResponse.json(settings);
      }),
    );
    scanAnswering(
      scanAnswered({
        result: { root: '/Users/you/projects', found: 2, added: 0, missing: 0, skipped: 0 },
        failure: null,
      }),
      asked,
    );
    openPage();

    // when
    await user.click(await screen.findByRole('radio', { name: 'Your folder' }));

    // then
    expect(
      await screen.findByText('Found 2 repositories in /Users/you/projects: 0 new.'),
    ).toBeTruthy();
    expect(asked).toHaveBeenCalledTimes(1);
  });

  test('Given a member of the code host, when they check two repositories and import them, then their slugs are sent, the import is toasted and the dialog closes; one already theirs cannot be unchecked', async () => {
    // given
    const user = userEvent.setup();
    const sent: ImportBody[] = [];
    const pages: string[] = [];
    answer([]);
    server.use(
      get('/workspace', ON_CODE_HOST),
      http.get(apiUrl('/projects/import'), ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor') ?? 'first';
        pages.push(cursor);
        return HttpResponse.json(
          cursor === 'first'
            ? onBitbucket(
                [importable('payments-api'), importable('acme-worker', 'project-worker')],
                'after-worker',
              )
            : onBitbucket([importable('ledger')], null),
        );
      }),
      http.post(apiUrl('/projects/import'), async ({ request }) => {
        sent.push((await request.json()) as ImportBody);
        return HttpResponse.json({ imported: 2, added: 2 } satisfies ImportResult);
      }),
    );
    openPage();
    const dialog = await openImport(user);

    // when
    await user.click(await within(dialog).findByRole('checkbox', { name: 'acme/payments-api' }));
    await user.click(within(dialog).getByRole('button', { name: 'Load more' }));
    await user.click(await within(dialog).findByRole('checkbox', { name: 'acme/ledger' }));
    expect(
      within(dialog).getByRole('checkbox', { name: 'acme/acme-worker' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(within(dialog).getByText('Already yours')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Import 2' }));

    // then
    expect(await screen.findByText('Imported 2 repositories')).toBeTruthy();
    expect(sent).toEqual([
      { codeHost: 'bitbucket', repositories: ['acme/payments-api', 'acme/ledger'] },
    ]);
    // One code host: nothing to choose.
    expect(within(dialog).queryByRole('combobox', { name: 'Code host' })).toBeNull();
    // Each page read once: the import does not read again the pages of the dialog it closes.
    expect(pages).toEqual(['first', 'after-worker']);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('Given a member with a credential on Bitbucket and on GitHub, when they choose GitHub, then its repositories are listed and the one checked is imported from it', async () => {
    // given
    const user = userEvent.setup();
    const sent: ImportBody[] = [];
    const asked: (string | null)[] = [];
    answer([]);
    server.use(
      get('/workspace', ON_CODE_HOST),
      http.get(apiUrl('/projects/import'), ({ request }) => {
        const codeHost = new URL(request.url).searchParams.get('codeHost');
        asked.push(codeHost);
        return HttpResponse.json({
          codeHost: codeHost ?? 'bitbucket',
          codeHosts: [BITBUCKET, FAILING_GITHUB],
          repositories: [importable(codeHost === 'github' ? 'shop' : 'payments-api')],
          nextCursor: null,
        } satisfies ImportablePage);
      }),
      http.post(apiUrl('/projects/import'), async ({ request }) => {
        sent.push((await request.json()) as ImportBody);
        return HttpResponse.json({ imported: 1, added: 1 } satisfies ImportResult);
      }),
    );
    openPage();
    const dialog = await openImport(user);
    await within(dialog).findByRole('checkbox', { name: 'acme/payments-api' });
    const codeHost = within(dialog).getByRole('combobox', { name: 'Code host' });
    expect((codeHost as HTMLSelectElement).value).toBe('bitbucket');
    // Each code host says how its last test went, and the list says which one it shows (D229).
    expect(
      within(codeHost)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Bitbucket · working', 'GitHub · its last test failed']);
    expect(within(dialog).getByRole('heading', { name: 'Repositories on Bitbucket' })).toBeTruthy();

    // when
    await user.click(within(dialog).getByRole('checkbox', { name: 'acme/payments-api' }));
    await user.selectOptions(codeHost, 'github');
    await user.click(await within(dialog).findByRole('checkbox', { name: 'acme/shop' }));
    // A failing code host still lists what it can read, under its own name (D229).
    expect(within(dialog).getByRole('heading', { name: 'Repositories on GitHub' })).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Import 1' }));

    // then
    expect(await screen.findByText('Imported 1 repository')).toBeTruthy();
    expect(asked).toEqual([null, 'github']);
    // The repository checked on Bitbucket is not imported from GitHub.
    expect(sent).toEqual([{ codeHost: 'github', repositories: ['acme/shop'] }]);
  });

  test('Given a search, when it is typed, then the code host is asked for it once typing stops, and no match is said', async () => {
    // given
    const user = userEvent.setup();
    const queries: string[] = [];
    answer([]);
    server.use(
      get('/workspace', ON_CODE_HOST),
      http.get(apiUrl('/projects/import'), ({ request }) => {
        queries.push(new URL(request.url).searchParams.get('query') ?? '');
        return HttpResponse.json(onBitbucket([], null));
      }),
    );
    openPage();
    const dialog = await openImport(user);
    expect(
      await within(dialog).findByText('Your code host credential reads no repository.'),
    ).toBeTruthy();

    // when
    await user.type(within(dialog).getByLabelText('Search by name'), 'pay');

    // then
    await waitFor(() => expect(queries).toEqual(['', 'pay']));
    expect(
      await within(dialog).findByText('No repository of your code host matches “pay”.'),
    ).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Import' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  test('Given a code host that refuses the credential, when the dialog opens, then it says so, with the way to the Connectors page', async () => {
    const user = userEvent.setup();
    answer([]);
    server.use(
      get('/workspace', ON_CODE_HOST),
      http.get(apiUrl('/projects/import'), () =>
        refusal(400, {
          code: 'BITBUCKET_REQUEST_FAILED',
          message: 'Bitbucket has no credential: add one on the Connectors page',
        }),
      ),
    );
    openPage();

    const dialog = await openImport(user);

    expect(
      await within(dialog).findByText(
        'Bitbucket has no credential: add one on the Connectors page',
      ),
    ).toBeTruthy();
    expect(within(dialog).getByRole('link', { name: 'Open Connectors' })).toBeTruthy();
  });
});

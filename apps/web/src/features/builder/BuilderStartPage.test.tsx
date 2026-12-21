import type { StartBuilderTicketBody } from '@tillerly/contracts/builder/builder.types';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { toast } from 'sonner';
import { planPath } from '@/lib/pages/paths/plans';
import { actorView } from '@/mocks/fixtures/delivery';
import { meView } from '@/mocks/fixtures/members';
import {
  builderTicket,
  CHECKOUT,
  INSTALMENTS,
  MERCHANTS,
  MY_ACCOUNTS,
  projectTicket,
  SPRINT_43,
} from '@/mocks/fixtures/builder';
import { sessionView } from '@/mocks/fixtures/runs';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { BuilderStartPage } from './BuilderStartPage';
import { BuilderSidebar } from './components/BuilderSidebar';
import {
  BUILDER_START_PATH,
  BUILDER_START_TICKET_ROUTE,
  BUILDER_TICKET_ROUTE,
  builderStartTicketPath,
  builderTicketPath,
} from '@/lib/pages/paths/builder';
import type { Page } from '@tillerly/contracts/common/common.types';
import type {
  ProjectTicketsView,
  ProjectTicketView,
  UnconfiguredProject,
} from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type { TrackerSiteFailure } from '@tillerly/contracts/connectors/trackers/trackers.types';
import type { BranchesView } from '@tillerly/contracts/projects/projects.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// Proves Start Workflow against MSW, with its sidebar and toasts, the detail a sheet in jsdom's
// narrow window: the tickets listed and Load more, a search and Clear filters, the projects not
// read named, the sidebar's filters in the URL, and a ticket chosen and started with or without a
// plan, on a new or an existing branch (D136), the API's refusal under the button.
const STARTABLE = projectTicket({ key: 'PAYX-1501', summary: 'Show the fee on the summary' });
const PLANNED = projectTicket({
  key: 'PAYX-1502',
  summary: 'Refund the last instalment',
  plan: { id: 'plan-x', title: 'Refunds', position: 2, projectName: 'checkout' },
});
const IN_BUILDER = projectTicket({ key: 'PAYX-1503', builder: { id: 'bt-1503' } });
const EPIC = projectTicket({ key: 'PAYX-1504', isEpic: true, issueType: 'Epic' });
const ON_GITHUB = projectTicket({
  key: 'PAYX-1505',
  summary: 'Retry the instalment webhook',
  repositories: [INSTALMENTS],
  sprint: SPRINT_43,
  sprints: [SPRINT_43],
});

interface Answer {
  tickets: ProjectTicketView[];
  queries?: ProjectTicketsView['queries'];
  unconfigured?: UnconfiguredProject[];
  failures?: TrackerSiteFailure[];
}

// The list's answer: the tickets given, read on one site of the member's.
const ticketsView = ({
  tickets,
  queries = [{ tracker: 'jira', siteUrl: 'https://acme.atlassian.net', query: 'project = PAYX' }],
  unconfigured = [],
  failures = [],
}: Answer): ProjectTicketsView => ({
  queries,
  tickets,
  truncated: false,
  accounts: MY_ACCOUNTS,
  unconfigured,
  failures,
});

const pageOf = (items: RunView[]): Page<RunView> => ({ items, next: null });

// Two resolver slots, the first running a session: one is free.
const serve = (answer: Answer = { tickets: [PLANNED, STARTABLE, IN_BUILDER, EPIC] }) =>
  server.use(
    get('/project-tickets', ticketsView(answer)),
    get('/actors', [actorView('resolver', 2), actorView('planner')]),
    http.get(apiUrl('/runs'), ({ request }) =>
      HttpResponse.json(
        pageOf(
          new URL(request.url).searchParams.get('status') === 'running'
            ? [sessionView({ id: 'run-1', actorType: 'resolver', slot: 1, status: 'running' })]
            : [],
        ),
      ),
    ),
  );

// The body of the Start the API was sent, once it was.
const captureStart = (answer = builderTicket({ id: 'bt-1501', key: 'PAYX-1501' })) => {
  const sent: StartBuilderTicketBody[] = [];
  server.use(
    http.post(apiUrl('/builder-tickets'), async ({ request }) => {
      sent.push((await request.json()) as StartBuilderTicketBody);
      return HttpResponse.json(answer);
    }),
  );
  return sent;
};

// The page, the ticket chosen as the router gives its key: one component on both routes, as the app's
// descriptors render it, so that choosing a ticket keeps the page.
const StartRoute = () => <BuilderStartPage ticketKey={useParams().key ?? null} />;

// Start Workflow as the frame holds it: the sidebar's filters beside the page, the toasts, and the
// Builder ticket's page a started ticket's toast opens. The window is narrow in jsdom: the detail is
// a sheet.
const openStart = (route = BUILDER_START_PATH) => {
  const frame = (page: React.ReactNode) => (
    <TooltipProvider>
      <SidebarProvider>
        <BuilderSidebar />
      </SidebarProvider>
      {page}
      <Toaster />
    </TooltipProvider>
  );
  return renderRoutes(
    [
      { path: BUILDER_START_PATH, element: frame(<StartRoute />) },
      { path: BUILDER_START_TICKET_ROUTE, element: frame(<StartRoute />) },
      { path: BUILDER_TICKET_ROUTE, element: <p>The Builder ticket</p> },
    ],
    route,
    meView(),
  );
};

const list = () => screen.getByRole('list', { name: 'Tickets of your projects' });

const rowOf = (key: string): HTMLElement =>
  within(list()).getByRole('link', { name: new RegExp(key) });

const detail = () => screen.getByRole('dialog', { name: 'Ticket' });

beforeEach(() => {
  server.use(get('/me', meView()));
});

afterEach(() => {
  toast.dismiss();
});

describe('BuilderStartPage, the list', () => {
  test('Given tickets that can start, one of a plan, one in the Builder and an epic, when the page opens, then the first ones are listed first, the one of a plan says why, and the last two are not listed', async () => {
    serve();

    openStart();

    await screen.findByText('Show the fee on the summary');
    expect(
      within(list())
        .getAllByRole('link')
        .map((row) => row.textContent),
    ).toEqual([expect.stringContaining('PAYX-1501'), expect.stringContaining('PAYX-1502')]);
    within(rowOf('PAYX-1502')).getByText('Of a plan');
    screen.getByText('Showing 2 of 2');
    screen.getByText(
      "Read from your trackers with each project's ticket filter. Epics and tickets already in the Builder are not listed.",
    );
    screen.getByRole('link', { name: 'Builder' });
  });

  test('Given a search, when it matches nothing, then it says so, and Clear filters lists every ticket again', async () => {
    const user = userEvent.setup();
    serve();
    const { router } = openStart();
    const search = await screen.findByRole('textbox', {
      name: 'Search the tickets of your projects by key or summary',
    });

    await user.type(search, 'fee');

    await expect.poll(() => screen.queryByText('Refund the last instalment')).toBeNull();
    expect(router.state.location.search).toBe('?q=fee');

    await user.type(search, ' and nothing else');

    await screen.findByText('No ticket matches these filters.');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await screen.findByText('Refund the last instalment');
    expect(router.state.location.search).toBe('');
  });

  test('Given thirty tickets, when the page opens, then it shows 25, and Load more the rest', async () => {
    const user = userEvent.setup();
    serve({
      tickets: Array.from({ length: 30 }, (_, index) =>
        projectTicket({ key: `PAYX-${2000 + index}` }),
      ),
    });
    openStart();

    await screen.findByText('Showing 30 of 30');
    expect(within(list()).getAllByRole('link')).toHaveLength(25);

    await user.click(screen.getByRole('button', { name: 'Load more' }));

    expect(within(list()).getAllByRole('link')).toHaveLength(30);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  test('Given a project not read and a site that did not answer, when the page opens, then each is named with where to fix it, and the other tickets are listed', async () => {
    serve({
      tickets: [STARTABLE],
      unconfigured: [
        {
          id: MERCHANTS.id,
          name: MERCHANTS.name,
          reason: 'readsNoTicket',
          ticketsKey: 'repository',
        },
      ],
      failures: [
        {
          tracker: 'jira',
          siteUrl: 'https://other.atlassian.net',
          message: 'Jira refused the credential (401): the email or the token is wrong',
        },
      ],
    });

    openStart();

    await screen.findByText('The tickets on https://other.atlassian.net could not be read');
    screen.getByText('Jira refused the credential (401): the email or the token is wrong');
    screen.getByText(
      'No ticket read for acme-merchant-services-api: its Tickets filter matches none. Check its Issues repository and its label.',
    );
    expect(
      screen.getByRole('link', { name: 'Open Settings › Projects' }).getAttribute('href'),
    ).toBe(pageInTenant('/settings/projects'));
    rowOf('PAYX-1501');
  });

  test('Given a site that did not answer and nothing listed, when the page opens, then its failure is said alone: never that every ticket is done, planned or in the Builder', async () => {
    serve({
      tickets: [],
      failures: [
        {
          tracker: 'jira',
          siteUrl: 'https://other.atlassian.net',
          message: 'Jira refused the credential (401): the email or the token is wrong',
        },
      ],
    });

    openStart();

    await screen.findByText('The tickets on https://other.atlassian.net could not be read');
    expect(screen.queryByText(/every one is done, planned or in the Builder/)).toBeNull();
  });

  test('Given no enabled project with its ticket source, when the page opens, then it says where to set one, and nothing is listed', async () => {
    serve({ tickets: [], queries: [] });

    openStart();

    await screen.findByText(
      'No enabled project says where its tickets are. Configure one on Settings › Projects: its Tickets connector, and the project or repository its tickets are in.',
    );
    expect(screen.queryByRole('list', { name: 'Tickets of your projects' })).toBeNull();
  });
});

describe('BuilderStartPage, the filters in the sidebar', () => {
  test('Given Start Workflow open, when the sidebar is drawn, then it holds the filters, not the Builder tickets', async () => {
    serve();

    openStart();

    await screen.findByRole('navigation', { name: 'Filters' });
    expect(screen.queryByRole('navigation', { name: 'Builder tickets' })).toBeNull();
  });

  test('Given tickets of two repositories on two code hosts, when a repository is unchecked, then its tickets leave the list, the URL keeps it, and its count stays', async () => {
    const user = userEvent.setup();
    serve({ tickets: [STARTABLE, ON_GITHUB] });
    const { router } = openStart();
    const checkout = await screen.findByRole('checkbox', {
      name: 'acme-loan-checkout-web, 1 ticket',
    });
    screen.getByRole('group', { name: 'Code host' });

    await user.click(checkout);

    await expect.poll(() => screen.queryByText('Show the fee on the summary')).toBeNull();
    rowOf('PAYX-1505');
    expect(router.state.location.search).toBe(`?hide=${CHECKOUT.id}`);
    expect(checkout.getAttribute('aria-checked')).toBe('false');
    screen.getByText('Showing 1 of 2');
  });

  test('Given tickets in the active and the next sprint, when the next is chosen, then only its tickets are listed, and the backlog lists none of them', async () => {
    const user = userEvent.setup();
    serve({ tickets: [STARTABLE, ON_GITHUB] });
    openStart();
    const sprints = await screen.findByRole('group', { name: 'Sprint' });

    await user.click(within(sprints).getByRole('button', { name: SPRINT_43.name }));

    await expect.poll(() => screen.queryByText('Show the fee on the summary')).toBeNull();
    expect(
      within(sprints).getByRole('button', { name: SPRINT_43.name }).getAttribute('aria-pressed'),
    ).toBe('true');

    await user.click(within(sprints).getByRole('button', { name: 'Backlog' }));

    await screen.findByText('No ticket matches these filters.');
  });

  test('Given a repository unchecked, when its section is closed, then its checkboxes go and its name says how many are hidden; opened again, they are back', async () => {
    const user = userEvent.setup();
    serve({ tickets: [STARTABLE, ON_GITHUB] });
    openStart(`${BUILDER_START_PATH}?hide=${CHECKOUT.id}`);
    const toggle = await screen.findByRole('button', { name: /^Repository/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    await user.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent).toContain('1 hidden');
    expect(screen.queryByRole('checkbox', { name: /acme-loan-checkout-web/ })).toBeNull();

    await user.click(toggle);

    screen.getByRole('checkbox', { name: 'acme-loan-checkout-web, 1 ticket' });
  });

  test('Given tickets of one code host, when the sidebar is drawn, then it offers no code host', async () => {
    serve({ tickets: [STARTABLE] });

    openStart();

    await screen.findByRole('group', { name: 'Repository' });
    expect(screen.queryByRole('group', { name: 'Code host' })).toBeNull();
  });
});

describe('BuilderStartPage, the ticket chosen and its Start', () => {
  test('Given a ticket that can start, when its row is chosen, then the URL names it, keeping the filters, and the detail says its facts, where it starts and what happens next, a slot free of two', async () => {
    const user = userEvent.setup();
    serve();
    const { router } = openStart(`${BUILDER_START_PATH}?q=PAYX`);

    await user.click(await screen.findByText('Show the fee on the summary'));

    expect(router.state.location.pathname).toBe(pageInTenant(builderStartTicketPath('PAYX-1501')));
    expect(router.state.location.search).toBe('?q=PAYX');
    const pane = await screen.findByRole('dialog', { name: 'Ticket' });
    expect(within(pane).getByRole('link', { name: 'PAYX-1501' }).getAttribute('href')).toBe(
      'https://acme.atlassian.net/browse/PAYX-1501',
    );
    within(pane).getByText('Bug · PAYX Sprint 42', { exact: false });
    within(pane).getByRole('heading', { name: 'Show the fee on the summary' });
    within(pane).getByText(CHECKOUT.name);
    expect(
      within(pane).getByRole('radio', { name: 'With a plan' }).getAttribute('aria-checked'),
    ).toBe('true');
    within(pane).getByText('A plan is created with this ticket as T1.');
    await within(pane).findByText(
      'A resolver takes it when a slot is free. Now: 1 of 2 free. Until you choose your number on Settings › Harness, you have as many as the limit allows.',
    );
    // Under the modal sheet, the list is hidden from the tree.
    const row = within(
      screen.getByRole('list', { name: 'Tickets of your projects', hidden: true }),
    ).getByRole('link', { name: /PAYX-1501/, hidden: true });
    expect(row.getAttribute('aria-current')).toBe('page');
  });

  test('Given a ticket chosen, when Start Workflow is pressed, then it is sent with a plan, the toast says it is in the Builder, and the page stays on the list with nothing chosen; Open goes to its page', async () => {
    const user = userEvent.setup();
    serve();
    const sent = captureStart();
    const { router } = openStart(builderStartTicketPath('PAYX-1501'));
    await user.click(await screen.findByRole('button', { name: 'Details' }));

    await user.click(within(detail()).getByRole('button', { name: 'Start Workflow' }));

    await screen.findByText('PAYX-1501 is in the Builder: the planner reads it next');
    expect(sent).toEqual([{ key: 'PAYX-1501', projectId: CHECKOUT.id, withPlan: true }]);
    expect(router.state.location.pathname).toBe(pageInTenant(BUILDER_START_PATH));

    // A click with no pointer: sonner captures the pointer of a toast pressed, which jsdom has not.
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    await screen.findByText('The Builder ticket');
    expect(router.state.location.pathname).toBe(pageInTenant(builderTicketPath('bt-1501')));
  });

  test('Given a ticket two projects read, when a branch of the first is chosen, then Without a plan and the second repository, then it is sent so, on a new branch: a branch is one repository’s (D136)', async () => {
    const user = userEvent.setup();
    serve({
      tickets: [projectTicket({ key: 'PAYX-1520', repositories: [CHECKOUT, INSTALMENTS] })],
    });
    server.use(
      http.get(apiUrl(`/projects/${CHECKOUT.id}/branches`), () =>
        HttpResponse.json<BranchesView>({
          branches: [{ name: 'PAYX-1520-spike', committedOn: null, pullRequestId: 3 }],
          nextCursor: null,
        }),
      ),
    );
    const sent = captureStart(builderTicket({ key: 'PAYX-1520' }));
    openStart(builderStartTicketPath('PAYX-1520'));
    await user.click(await screen.findByRole('button', { name: 'Details' }));

    const branch = within(detail()).getByRole('combobox', { name: 'Branch' });
    await user.click(branch);
    await screen.findByText('PR #3 open');
    await user.click(screen.getByRole('option', { name: /PAYX-1520-spike/ }));
    expect(branch.textContent).toContain('PAYX-1520-spike');
    await user.selectOptions(
      within(detail()).getByRole('combobox', { name: 'Starts in' }),
      INSTALMENTS.id,
    );
    expect(branch.textContent).toContain('New branch');
    await user.click(within(detail()).getByRole('radio', { name: 'Without a plan' }));
    within(detail()).getByText('Tillerly opens a plan to hold it, with nothing for you to review.');
    await user.click(within(detail()).getByRole('button', { name: 'Start Workflow' }));

    await expect
      .poll(() => sent)
      .toEqual([{ key: 'PAYX-1520', projectId: INSTALMENTS.id, withPlan: false }]);
  });

  test('Given the API refusing a Start, when Start Workflow is pressed, then its words are said under it', async () => {
    const user = userEvent.setup();
    serve();
    server.use(
      http.post(apiUrl('/builder-tickets'), () =>
        refusal(409, {
          code: 'ALREADY_IN_BUILDER',
          message: 'PAYX-1501 is already in the Builder',
        }),
      ),
    );
    openStart(builderStartTicketPath('PAYX-1501'));
    await user.click(await screen.findByRole('button', { name: 'Details' }));

    await user.click(within(detail()).getByRole('button', { name: 'Start Workflow' }));

    await within(detail()).findByText('PAYX-1501 is already in the Builder');
  });

  test('Given a ticket of a plan chosen, when its detail opens, then it says why it cannot start and leads to its plan, with no Start Workflow', async () => {
    const user = userEvent.setup();
    serve();
    openStart(builderStartTicketPath('PAYX-1502'));

    await user.click(await screen.findByRole('button', { name: 'Details' }));

    within(detail()).getByText(
      'It is a ticket of the plan “Refunds”: it starts when the plan is implemented.',
    );
    expect(within(detail()).getByRole('link', { name: 'Open the plan' }).getAttribute('href')).toBe(
      pageInTenant(planPath('plan-x')),
    );
    expect(within(detail()).queryByRole('button', { name: 'Start Workflow' })).toBeNull();
  });

  test('Given the key of a ticket in the Builder in the URL, when the page opens, then the detail says it is not in the list', async () => {
    const user = userEvent.setup();
    serve();
    openStart(builderStartTicketPath('PAYX-1503'));

    await user.click(await screen.findByRole('button', { name: 'Details' }));

    within(detail()).getByText(
      'PAYX-1503 is not in the list: it may be in the Builder now, or no longer read.',
    );
  });
});

import { INTERNAL_ERROR } from '@tillerly/contracts/common/common.constants';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse, type HttpHandler } from 'msw';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { useParams } from 'react-router';
import { toast } from 'sonner';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage, pageInTenant } from '@/test/render';
import { builderTicket, steps } from '@/mocks/fixtures/builder';
import { ACTORS, askedStop, failedStop, humanAction } from '@/mocks/fixtures/delivery';
import { BEA, meView } from '@/mocks/fixtures/members';
import { project } from '@/mocks/fixtures/plans';
import { sessionView } from '@/mocks/fixtures/runs';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { AgentList } from './components/AgentList';
import { WorkPage } from './WorkPage';
import type { Page } from '@tillerly/contracts/common/common.types';
import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import type { TicketView } from '@tillerly/contracts/work/work.types';

// Work over MSW, as the member drives it: Needs you, the detail of an item chosen (on the sheet of
// a narrow window) with its one action and its facts, Mark as done and Undo, Show done, nothing
// waiting, the API failing never said empty; Your tickets and the claimed ticket's menu; the Agents
// in the sidebar; and a resolver's session that stopped (D159), answered or fixed.
//
// Each row's title, ticket and who asks, the header's count, the first marked when the URL names
// none; an item chosen in the URL, its ticket's summary from the Builder, the card of who asks with
// Open PR and Open the session, its facts linked on the tracker and the code host; Copy the message
// holding the whole message on the clipboard, with its toast; Start Workflow on a triage item, in
// the project the triage read; Mark as done with no question asked and Undo in its toast (done,
// then reopen), and its refusal in the detail; Show done, the done items struck and one chosen
// ticked. Your tickets: the member's own, what needs them first, each with where it is and its
// link, All N in the Builder, the menu only on a claimed one; its status read as the menu opens and
// the new one alone sent; Stop tracking asking first. The Agents: each slot, a running session
// linked, a question asked, the free ones, the idle publisher left out, the member's own sessions
// asked for (`mine=true`); none on another page. A session that stopped with two questions — no
// Mark as done, the first recommendation kept and the member's own answer to the second, both sent
// together, its toast —; `SESSION_STILL_RUNNING` said under the button; a session that could not
// start its harness — its Runner's words, Fix it on Settings › Harness, Resume resuming its ticket.
//
// The project of the items, on Jira: their keys link to its site.
const LINKED_PROJECTS = [project({ id: 'p-checkout' })];

const SETTINGS: WorkspaceSettings = {
  reposRoot: '/Users/dora/projects',
  projectsSource: 'folder',
};

const PULL_REQUEST_URL = 'https://bitbucket.org/acme/acme-loan-checkout-web/pull-requests/318';

const OPEN_THE_PR = humanAction({
  id: 'ha-open-pr',
  message: 'Open the pull request\nI pushed fix/PAYX-1423 and 128 tests pass.',
  slot: 1,
  ticketKey: 'PAYX-1423',
  pullRequestId: 318,
  pullRequestUrl: PULL_REQUEST_URL,
  runId: 'run-7f3a',
  createdAt: '2026-10-01T08:10:00.000Z',
});

const REPLY = humanAction({
  id: 'ha-reply',
  message: 'Paste the reply to 3 comments\nRound the last instalment down: done in 4be21c7.',
  slot: 2,
  ticketKey: 'PAYX-1439',
  createdAt: '2026-10-01T07:55:00.000Z',
});

const GROOM = humanAction({
  id: 'ha-groom',
  message: 'Groom and start this bug\n"Fee missing on the summary", from the logs of acme-api.',
  actorType: 'triage',
  ticketKey: 'PAYX-1460',
  runId: 'run-triage-1',
  createdAt: '2026-10-01T07:00:00.000Z',
});

const REPLIED = humanAction({
  id: 'ha-replied',
  message: 'Reply to comments #9918, #9921: fixed in 4be21c7.',
  slot: 2,
  ticketKey: 'PAYX-1439',
  done: true,
});

// Ada's tickets in the Builder: one at its pull request waiting for her, one a resolver works on;
// and Bea's.
const AT_REVIEW = builderTicket({
  id: 'bt-1423',
  key: 'PAYX-1423',
  summary: 'Round the last instalment down like the others',
  projectId: 'p-checkout',
  currentStep: 'pull_request',
  steps: steps({ plan: 'done', publish: 'skipped', resolve: 'done', pull_request: 'needs_you' }),
  deliveryTicket: { id: 't-1423', resumeAs: null },
});

const RESOLVING = builderTicket({
  id: 'bt-1450',
  key: 'PAYX-1450',
  summary: 'Stream the export for large accounts',
  currentStep: 'resolve',
  steps: steps({ plan: 'done', publish: 'skipped', resolve: 'running' }),
});

const BEAS = builderTicket({ id: 'bt-1470', key: 'PAYX-1470', summary: 'Bea’s', owner: BEA });

const DELIVERY_TICKET: TicketView = {
  id: 't-1423',
  projectId: 'p-checkout',
  projectName: 'acme-loan-checkout-web',
  codeHostRepo: 'acme/acme-loan-checkout-web',
  key: 'PAYX-1423',
  summary: 'Round the last instalment down like the others',
  planId: null,
  slot: 1,
  branch: 'fix/PAYX-1423',
  pullRequestId: 318,
  pullRequestUrl: PULL_REQUEST_URL,
  status: 'pr_open',
  lastCommentSeen: null,
  notes: null,
  createdAt: '2026-09-28T10:00:00.000Z',
  updatedAt: '2026-10-01T08:12:00.000Z',
  runs: 3,
  costUsd: 1.84,
  durationMs: 1_260_000,
  openHumanActions: 1,
  followUpRun: null,
  resumeAs: null,
};

const pageOf = <T,>(items: T[]): Page<T> => ({ items, next: null });

// GET /human-actions answers the open items, or the done ones with done=true.
const humanActions = (open: HumanActionView[], done: HumanActionView[]): HttpHandler =>
  http.get(apiUrl('/human-actions'), ({ request }) =>
    HttpResponse.json(
      new URL(request.url).searchParams.get('done') === 'true' ? pageOf(done) : pageOf(open),
    ),
  );

// GET /builder-tickets answers the active ones; none done or declined.
const builderTickets = (active: BuilderTicketView[]): HttpHandler =>
  http.get(apiUrl('/builder-tickets'), ({ request }) =>
    HttpResponse.json(new URL(request.url).searchParams.get('status') === 'active' ? active : []),
  );

const answer = ({
  open = [OPEN_THE_PR, REPLY, GROOM],
  done = [REPLIED],
  tickets = [AT_REVIEW, BEAS, RESOLVING],
}: {
  open?: HumanActionView[];
  done?: HumanActionView[];
  tickets?: BuilderTicketView[];
} = {}) =>
  server.use(
    get('/workspace', SETTINGS),
    get('/projects', LINKED_PROJECTS),
    humanActions(open, done),
    builderTickets(tickets),
  );

// Work at /work or /work/:id, as the router hands it its id, with the toasts its writes show. jsdom
// matches no media query: the window is narrow, and the detail is a sheet.
const RoutedWork = () => <WorkPage id={useParams().id ?? null} />;

const openWork = (route = '/work') =>
  renderPage(
    <>
      <RoutedWork />
      <Toaster />
    </>,
    { route, path: '/work/:id?', me: meView() },
  );

const needsYou = () => screen.getByRole('region', { name: 'Needs you' });

const detailSheet = () => screen.findByRole('dialog', { name: 'Details' });

beforeAll(() => {
  // A toast is swiped from where it is pressed, which jsdom does not capture.
  Element.prototype.setPointerCapture ??= () => {};
});

afterEach(() => {
  toast.dismiss();
});

describe('WorkPage', () => {
  test('Given open human actions, when Work opens, then each row says its title, its ticket and who asks, and the header how many need you', async () => {
    answer();

    openWork();

    const rows = await within(needsYou()).findAllByRole('link');
    expect(rows.map((row) => row.textContent?.split(' ago')[0] ?? '')).toEqual([
      expect.stringMatching(/^Open the pull requestPAYX-1423 · Resolver 1/),
      expect.stringMatching(/^Paste the reply to 3 commentsPAYX-1439 · Resolver 2/),
      expect.stringMatching(/^Groom and start this bugPAYX-1460 · Triage/),
    ]);
    expect(screen.getByText('3 need you')).toBeTruthy();
    // No id in the URL: the first is the one shown.
    expect(rows[0]?.getAttribute('aria-current')).toBe('page');
    expect(rows[0]?.getAttribute('href')).toBe(pageInTenant('/work/ha-open-pr'));
  });

  test('Given an item naming its pull request, when it is chosen, then its detail says its ticket, asks with Open PR and its session, and lists its facts', async () => {
    answer();
    const { router } = openWork();

    await userEvent.click(await within(needsYou()).findByRole('link', { name: /^Open the pull/ }));

    expect(router.state.location.pathname).toBe(pageInTenant('/work/ha-open-pr'));
    const detail = await detailSheet();
    // What it is about: its ticket, and the summary the Builder holds of it.
    await waitFor(() =>
      expect(detail.textContent).toContain(
        'PAYX-1423 · Round the last instalment down like the others',
      ),
    );
    expect(within(detail).getByRole('heading', { name: 'Open the pull request' })).toBeTruthy();
    const ask = within(detail).getByRole('region', { name: 'Resolver 1 asks' });
    expect(ask.textContent).toContain('I pushed fix/PAYX-1423 and 128 tests pass.');
    expect(within(ask).getByRole('link', { name: 'Open PR' }).getAttribute('href')).toBe(
      PULL_REQUEST_URL,
    );
    expect(within(ask).getByRole('link', { name: 'Open the session' }).getAttribute('href')).toBe(
      pageInTenant('/runs/run-7f3a'),
    );
    expect(within(detail).getByRole('link', { name: 'PAYX-1423' }).getAttribute('href')).toBe(
      'https://acme.atlassian.net/browse/PAYX-1423',
    );
    expect(within(detail).getByRole('link', { name: 'PR #318' }).getAttribute('href')).toBe(
      PULL_REQUEST_URL,
    );
  });

  test('Given a resolver’s reply to paste, when Copy the message is clicked, then the clipboard holds the whole message and a toast says so', async () => {
    answer();
    const user = userEvent.setup();
    openWork('/work/ha-reply');

    await user.click(await screen.findByRole('button', { name: 'Details' }));
    const ask = within(await detailSheet()).getByRole('region', { name: 'Resolver 2 asks' });
    await user.click(within(ask).getByRole('button', { name: 'Copy the message' }));

    await waitFor(async () => expect(await navigator.clipboard.readText()).toBe(REPLY.message));
    expect(await screen.findByText('Message copied')).toBeTruthy();
  });

  test('Given a bug the triage filed, when Start Workflow is chosen in its card, then it starts in the project the triage read', async () => {
    answer();
    const started: unknown[] = [];
    server.use(
      http.post(apiUrl('/builder-tickets'), async ({ request }) => {
        started.push(await request.json());
        return HttpResponse.json(builderTicket({ id: 'bt-1460', key: 'PAYX-1460' }));
      }),
    );
    openWork('/work/ha-groom');

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    const ask = within(await detailSheet()).getByRole('region', { name: 'Triage asks' });
    await userEvent.click(within(ask).getByRole('button', { name: 'Start PAYX-1460' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start Workflow' }));

    await waitFor(() =>
      expect(started).toEqual([{ key: 'PAYX-1460', projectId: 'p-checkout', withPlan: true }]),
    );
  });

  test('Given two bugs of two projects, when the second is chosen after the first and started, then it starts in its own project', async () => {
    const OTHER_BUG = humanAction({
      id: 'ha-other-bug',
      message: 'Start this bug too\n"Timeout on the export", from the logs of acme-exports.',
      actorType: 'triage',
      ticketKey: 'PAYX-1461',
      projectId: 'p-exports',
      projectName: 'acme-exports',
      runId: 'run-triage-1',
    });
    answer({ open: [GROOM, OTHER_BUG] });
    const started: unknown[] = [];
    server.use(
      http.post(apiUrl('/builder-tickets'), async ({ request }) => {
        started.push(await request.json());
        return HttpResponse.json(builderTicket({ id: 'bt-1461', key: 'PAYX-1461' }));
      }),
    );
    const { router } = openWork('/work/ha-groom');
    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    within(await detailSheet()).getByRole('button', { name: 'Start PAYX-1460' });

    await router.navigate(pageInTenant('/work/ha-other-bug'));
    await userEvent.click(await screen.findByRole('button', { name: 'Start PAYX-1461' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Start Workflow' }));

    await waitFor(() =>
      expect(started).toEqual([{ key: 'PAYX-1461', projectId: 'p-exports', withPlan: true }]),
    );
  });

  test('Given an open item, when Mark as done is ticked, then it is done with no question asked, and Undo in the toast opens it again', async () => {
    answer();
    const calls: string[] = [];
    server.use(
      http.post(apiUrl('/human-actions/:id/:write'), ({ params }) => {
        calls.push(`${String(params.write)} ${String(params.id)}`);
        return HttpResponse.json(REPLY);
      }),
    );
    openWork('/work/ha-reply');

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    await userEvent.click(
      within(await detailSheet()).getByRole('checkbox', { name: 'Mark as done' }),
    );

    expect(await screen.findByText('Done: Paste the reply to 3 comments')).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // The sheet closed, the toast is within reach.
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(calls).toEqual(['done ha-reply', 'reopen ha-reply']));
  });

  test('Given an item gone meanwhile, when it is marked done, then the refusal is said in its detail', async () => {
    answer();
    server.use(
      http.post(apiUrl('/human-actions/:id/done'), () =>
        refusal(404, { code: 'HUMAN_ACTION_NOT_FOUND', message: 'Human action not found' }),
      ),
    );
    openWork('/work/ha-reply');

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    const detail = await detailSheet();
    await userEvent.click(within(detail).getByRole('checkbox', { name: 'Mark as done' }));

    expect((await within(detail).findByRole('alert')).textContent).toBeTruthy();
  });

  test('Given Show done, when it is turned on, then the done items are listed struck, and one chosen shows ticked', async () => {
    answer();
    openWork();

    await userEvent.click(await screen.findByRole('switch', { name: 'Show done' }));
    const done = await screen.findByRole('region', { name: 'Done' });
    const replied = await within(done).findByRole('link', { name: /^Reply to comments/ });
    await userEvent.click(replied);

    expect(within(replied).getByText(/^Reply to comments/).className).toContain('line-through');
    const detail = await detailSheet();
    expect(
      within(detail).getByRole('checkbox', { name: 'Mark as done' }).getAttribute('aria-checked'),
    ).toBe('true');
  });

  test('Given nothing waits and no ticket of the member’s, when Work opens, then the list, the detail and Your tickets say so', async () => {
    answer({ open: [], tickets: [BEAS] });

    openWork();

    expect(await within(needsYou()).findByText('Nothing waits for you.')).toBeTruthy();
    expect(screen.getByText('0 need you')).toBeTruthy();
    expect(
      await screen.findByText('No ticket in progress: start one from the Builder.'),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start Workflow' }).getAttribute('href')).toBe(
      pageInTenant('/builder/start'),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(within(await detailSheet()).getByText('Nothing waits for you.')).toBeTruthy();
  });

  test('Given the API failing, when Work opens, then each list shows the failure and never says it is empty', async () => {
    server.use(
      get('/workspace', SETTINGS),
      get('/projects', LINKED_PROJECTS),
      http.get(apiUrl('/human-actions'), () => refusal(500, INTERNAL_ERROR)),
      http.get(apiUrl('/builder-tickets'), () => refusal(500, INTERNAL_ERROR)),
    );

    openWork();

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    expect(screen.queryByText('Nothing waits for you.')).toBeNull();
    expect(screen.queryByText('No ticket in progress: start one from the Builder.')).toBeNull();
  });
});

describe('Your tickets', () => {
  const yourTickets = () => screen.findByRole('region', { name: 'Your tickets' });

  test('Given the Builder’s active tickets, when Work opens, then the member’s own are listed, what needs them first, each with where it is and a link to its page', async () => {
    answer();

    openWork();

    const section = await yourTickets();
    const links = await within(section).findAllByRole('link', { name: /PAYX-/ });
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      [
        'PAYX-1423Round the last instalment down like the othersPull request · Needs you',
        pageInTenant('/builder/bt-1423'),
      ],
      [
        'PAYX-1450Stream the export for large accountsResolve · In progress',
        pageInTenant('/builder/bt-1450'),
      ],
    ]);
    expect(
      within(section).getByRole('link', { name: 'All 3 in the Builder' }).getAttribute('href'),
    ).toBe(pageInTenant('/builder'));
    // Only a ticket a resolver claimed has the resolvers' ticket to correct.
    expect(within(section).getAllByRole('button', { name: /^More actions for/ })).toHaveLength(1);
  });

  test('Given a ticket a resolver claimed, when its status is changed from its menu, then its status is read when the menu opens and the new one alone is sent', async () => {
    answer();
    let sent: unknown = null;
    server.use(
      get('/tickets/t-1423', DELIVERY_TICKET),
      http.patch(apiUrl('/tickets/t-1423'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(DELIVERY_TICKET);
      }),
    );
    openWork();

    await userEvent.click(
      await within(await yourTickets()).findByRole('button', {
        name: 'More actions for PAYX-1423',
      }),
    );
    const current = await screen.findByRole('menuitemradio', { name: 'PR open' });
    await waitFor(() => expect(current.getAttribute('aria-checked')).toBe('true'));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Merged' }));

    await waitFor(() => expect(sent).toEqual({ status: 'merged' }));
  });

  test('Given a ticket a resolver claimed, when Stop tracking is chosen, then it asks first, naming what is lost, and forgets it once confirmed', async () => {
    answer();
    const removed: string[] = [];
    server.use(
      get('/tickets/t-1423', DELIVERY_TICKET),
      http.delete(apiUrl('/tickets/:id'), ({ params }) => {
        removed.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openWork();

    await userEvent.click(
      await within(await yourTickets()).findByRole('button', {
        name: 'More actions for PAYX-1423',
      }),
    );
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Stop tracking…' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Stop tracking PAYX-1423?' });
    expect(confirm.textContent).toContain('Nothing changes on its tracker.');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Stop tracking' }));

    await waitFor(() => expect(removed).toEqual(['t-1423']));
  });
});

describe('AgentList', () => {
  const RESOLVER_AT_WORK: RunView = sessionView({
    id: 'run-143',
    actorType: 'resolver',
    slot: 1,
    status: 'running',
    targetTicketKey: 'PAYX-1450',
    startedAt: '2026-10-01T09:48:00.000Z',
  });

  const openAgents = (route: string) =>
    renderPage(
      <SidebarProvider>
        <AgentList />
      </SidebarProvider>,
      { route, me: meView() },
    );

  test('Given the member’s actors, a session running and a question asked, when Work is open, then each slot is a row saying what it does, linked to it', async () => {
    const asked: string[] = [];
    server.use(
      get('/actors', ACTORS),
      http.get(apiUrl('/runs'), ({ request }) => {
        const query = new URL(request.url).searchParams;
        asked.push(`${query.get('mine')} ${query.get('status')}`);
        return HttpResponse.json(
          pageOf(query.get('status') === 'running' ? [RESOLVER_AT_WORK] : []),
        );
      }),
      humanActions([REPLY], []),
    );

    openAgents('/work');

    const agents = await screen.findByRole('navigation', { name: 'Agents' });
    const resolver = await within(agents).findByRole('link', { name: /^Resolver 1/ });
    expect(resolver.getAttribute('href')).toBe(pageInTenant('/runs/run-143'));
    expect(resolver.textContent).toMatch(/^Resolver 1PAYX-1450 · /);
    expect(
      within(agents)
        .getByRole('link', { name: /^Resolver 2Waits for you$/ })
        .getAttribute('href'),
    ).toBe(pageInTenant('/work/ha-reply'));
    expect(within(agents).getByText('Resolver 3')).toBeTruthy();
    expect(within(agents).getAllByText('Free')).toHaveLength(3);
    expect(within(agents).queryByText('Publisher')).toBeNull();
    // The member's own sessions only.
    expect(asked.toSorted()).toEqual(['true queued', 'true running']);
  });

  test('Given another page, when the sidebar renders, then the Agents are not there', () => {
    openAgents('/builder');

    expect(screen.queryByRole('navigation', { name: 'Agents' })).toBeNull();
  });
});

// A resolver's sessions that stopped (D159): one asks two questions on PAY-7, one could not
// start on PAY-8.
const STOPPED = humanAction({
  id: 'ha-stopped',
  message: 'Which currency for the totals?\nKeep the old /export endpoint?',
  ticketKey: 'PAY-7',
  runId: 'run-stopped',
  stop: askedStop('ha-stopped'),
});
const FAILED = humanAction({
  id: 'ha-failed',
  message: 'The session could not go on\nThe harness did not start: spawn claude ENOENT',
  ticketKey: 'PAY-8',
  runId: 'run-failed',
  stop: failedStop('ha-failed'),
});

describe('A session that stopped, on Work (D159)', () => {
  test('Given a session that stopped with two questions, when its member keeps the first recommendation, writes their own answer to the second and clicks Answer and resume, then both are sent together and the ticket resumes', async () => {
    answer({ open: [STOPPED], done: [] });
    const sent: unknown[] = [];
    server.use(
      http.post(apiUrl('/human-actions/:id/answers'), async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ runId: 'run-resumed' });
      }),
    );
    openWork('/work/ha-stopped');

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    const detail = await detailSheet();
    expect(
      within(detail).getByRole('heading', { name: 'Resolver 1 stopped: 2 questions' }),
    ).toBeTruthy();
    expect(within(detail).queryByRole('checkbox', { name: 'Mark as done' })).toBeNull();
    const second = within(detail).getByRole('radiogroup', {
      name: /Keep the old \/export endpoint\?/,
    });
    await userEvent.click(within(second).getByRole('radio', { name: /Another answer/ }));
    await userEvent.type(
      within(detail).getByLabelText('Your answer'),
      'Remove it after the next release',
    );
    await userEvent.click(within(detail).getByRole('button', { name: 'Answer and resume' }));

    await waitFor(() =>
      expect(sent).toEqual([
        {
          answers: [
            { questionId: 'q-currency', answer: "EUR, the account's" },
            { questionId: 'q-endpoint', answer: 'Remove it after the next release' },
          ],
        },
      ]),
    );
    expect(await screen.findByText('Answered: PAY-7 resumes')).toBeTruthy();
  });

  test('Given a session that still runs, when its questions are answered, then the refusal is said under the button', async () => {
    answer({ open: [STOPPED], done: [] });
    server.use(
      http.post(apiUrl('/human-actions/:id/answers'), () =>
        refusal(409, {
          code: 'SESSION_STILL_RUNNING',
          message: 'A session still runs on PAY-7: answer once it ends',
        }),
      ),
    );
    openWork('/work/ha-stopped');

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    const detail = await detailSheet();
    await userEvent.click(within(detail).getByRole('button', { name: 'Answer and resume' }));

    expect((await within(detail).findByRole('alert')).textContent).toContain(
      'A session still runs on PAY-7: answer once it ends',
    );
  });

  test('Given a session that could not start its harness, when its item is opened, then it says so, Fix it leads to Settings › Harness, and Resume starts its ticket again', async () => {
    answer({ open: [FAILED], done: [] });
    const resumed: string[] = [];
    server.use(
      http.post(apiUrl('/tickets/:id/resume'), ({ params }) => {
        resumed.push(String(params.id));
        return HttpResponse.json({ runId: 'run-again' });
      }),
    );
    openWork('/work/ha-failed');

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    const detail = await detailSheet();
    expect(
      within(detail).getByRole('heading', { name: 'Resolver 1 could not go on' }),
    ).toBeTruthy();
    expect(within(detail).getByText(/spawn claude ENOENT/)).toBeTruthy();
    expect(
      within(detail)
        .getByRole('link', { name: 'Fix it on Settings › Harness' })
        .getAttribute('href'),
    ).toBe(pageInTenant('/settings/harness'));
    await userEvent.click(within(detail).getByRole('button', { name: 'Resume' }));

    await waitFor(() => expect(resumed).toEqual(['ticket-pay-8']));
  });
});

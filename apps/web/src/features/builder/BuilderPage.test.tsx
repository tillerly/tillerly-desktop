import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi, beforeEach } from 'vitest';
import { toast } from 'sonner';
import { meView, BEA } from '@/mocks/fixtures/members';
import { apiUrl, get } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage, renderRoutes, pageInTenant } from '@/test/render';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { builderTicket, plannedBuilderTicket, steps, withSessions } from '@/mocks/fixtures/builder';
import { logLine, runDetail } from '@/mocks/fixtures/runs';
import { projectView } from '@/mocks/fixtures/workspace';
import { BuilderPage } from './BuilderPage';
import { BuilderTicketPage } from './BuilderTicketPage';
import { BuilderSidebar } from './components/BuilderSidebar';
import { planPath } from '@/lib/pages/paths/plans';
import { planAssignees } from '@/mocks/fixtures/plans';
import {
  BUILDER_PATH,
  BUILDER_START_PATH,
  BUILDER_TICKET_ROUTE,
  builderTicketPath,
} from '@/lib/pages/paths/builder';

// The Builder's pages: the Builder tickets in the sidebar by group, /builder replaced by the first
// ticket that needs the member or the way to start one, and a Builder ticket's page — its header,
// its rail, its ask card with QA done, its stream, a Step chosen and the flow's dialog.

// Its pull request open, so the Step it is at is Pull request, and QA waits for the member.
const QA_WAITING = builderTicket({
  currentStep: 'pull_request',
  steps: steps({
    plan: 'done',
    publish: 'skipped',
    resolve: 'done',
    pull_request: 'waiting',
    ci: 'done',
    qa: 'needs_you',
  }),
});

const RESOLVING = builderTicket({
  id: 'bt-1600',
  key: 'PAYX-1600',
  summary: 'Log the merchant id on refusal',
  currentStep: 'resolve',
  steps: steps({ plan: 'done', publish: 'skipped', resolve: 'running' }),
});

// The Builder tickets by status: the active ones as given, none done or declined.
const serve = (active: BuilderTicketView[] = [QA_WAITING]) =>
  server.use(
    http.get(apiUrl('/builder-tickets'), ({ request }) =>
      HttpResponse.json(new URL(request.url).searchParams.get('status') === 'active' ? active : []),
    ),
    get(`/builder-tickets/${QA_WAITING.id}`, QA_WAITING),
  );

// A Builder ticket's page, with the toasts its writes show.
const openTicket = (id = QA_WAITING.id) =>
  renderPage(
    <TooltipProvider>
      <BuilderTicketPage id={id} />
      <Toaster />
    </TooltipProvider>,
    { route: builderTicketPath(id), path: BUILDER_TICKET_ROUTE, me: meView() },
  );

// The sidebar's part of the Builder, at a page of the Builder: the ticket of the URL is the one shown.
const openList = (route = builderTicketPath(QA_WAITING.id)) =>
  renderPage(
    <SidebarProvider>
      <BuilderSidebar />
    </SidebarProvider>,
    { route, me: meView() },
  );

// Ada asks: the work of the fixtures is hers.
beforeEach(() => {
  server.use(get('/me', meView()));
});

// The toasts are sonner's, kept outside React: one a test left would be shown again by the next
// test's Toaster.
afterEach(() => {
  toast.dismiss();
});

// Its pull request open on the reviewers, nobody at work on it: it waits on others.
const IN_REVIEW = builderTicket({
  id: 'bt-1610',
  key: 'PAYX-1610',
  summary: 'Show the merchant on the refund',
  currentStep: 'pull_request',
  steps: steps({ plan: 'done', publish: 'skipped', resolve: 'done', pull_request: 'waiting' }),
});

// The ticket a resolver works on, its session's log served.
const WITH_SESSION = builderTicket({
  id: QA_WAITING.id,
  currentStep: 'resolve',
  steps: withSessions(steps({ plan: 'done', publish: 'skipped', resolve: 'running' }), {
    resolve: 'run-1',
  }),
});

const serveSession = () =>
  server.use(
    get(`/builder-tickets/${WITH_SESSION.id}`, WITH_SESSION),
    get('/runs/run-1', runDetail('run-1', 'running')),
    get('/runs/run-1/logs', [
      logLine(1, 'system', 'Resolver 1 starting on acme-loan-checkout-web'),
      logLine(2, 'text', 'I read the rounding first.\nThen the tests.'),
      logLine(3, 'tool', 'Bash: npm test -- installments'),
      logLine(4, 'tool_error', 'npm test: 1 failed'),
    ]),
  );

describe('BuilderTicketList, the Builder tickets in the sidebar', () => {
  test('Given tickets of each group, when a page of the Builder is open, then they are listed under Needs you, Working and Waiting on others, in that order, each linking to its page', async () => {
    // given
    serve([IN_REVIEW, RESOLVING, QA_WAITING]);

    // when
    openList();

    // then
    const headings = await screen.findAllByRole('heading', { level: 3 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Needs you1',
      'Working1',
      'Waiting on others1',
    ]);
    const row = screen.getByRole('link', { name: /Round the last instalment/ });
    expect(row.getAttribute('href')).toBe(pageInTenant(builderTicketPath(QA_WAITING.id)));
    expect(row.textContent).toContain('PAYX-1423 · QA');
    expect(row.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Start Workflow' }).getAttribute('href')).toBe(
      pageInTenant(BUILDER_START_PATH),
    );
  });

  test('Given five tickets waiting on others, when the list opens, then it shows three and how many more, which opens them all', async () => {
    // given
    serve(
      Array.from({ length: 5 }, (_, index) =>
        builderTicket({
          id: `bt-17${index}`,
          key: `PAYX-17${index}`,
          summary: `Waiting ticket ${index}`,
          currentStep: 'pull_request',
          steps: IN_REVIEW.steps,
        }),
      ),
    );
    openList(BUILDER_PATH);
    await screen.findByText('Waiting ticket 0');
    expect(screen.queryByText('Waiting ticket 3')).toBeNull();

    // when
    await userEvent.click(screen.getByRole('button', { name: '2 more' }));

    // then
    screen.getByText('Waiting ticket 4');
  });

  test('Given the done tickets chosen in its menu, when the list reads them, then the URL keeps the choice and the list says none was merged', async () => {
    // given
    serve();
    const { router } = openList();

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'Show: Active' }));
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /Done/ }));

    // then
    await screen.findByText('No ticket has been merged from the Builder yet.');
    expect(router.state.location.search).toBe('?status=done');
  });

  test('Given no active Builder ticket, when the list opens, then it says so', async () => {
    serve([]);

    openList(BUILDER_PATH);

    await screen.findByText('Nothing in the Builder yet.');
  });

  test('Given a page outside the Builder, when the sidebar is drawn, then it has no Builder tickets', () => {
    serve();

    openList('/work');

    expect(screen.queryByRole('navigation', { name: 'Builder tickets' })).toBeNull();
  });
});

describe('BuilderPage, /builder', () => {
  test('Given a ticket that needs the member after one at work, when /builder opens, then it is replaced by the page of the first', async () => {
    // given
    serve([IN_REVIEW, QA_WAITING]);

    // when
    const { router } = renderRoutes(
      [
        { path: BUILDER_PATH, element: <BuilderPage /> },
        { path: BUILDER_TICKET_ROUTE, element: <p>The ticket</p> },
      ],
      BUILDER_PATH,
      meView(),
    );

    // then
    await screen.findByText('The ticket');
    expect(router.state.location.pathname).toBe(pageInTenant(builderTicketPath(QA_WAITING.id)));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  test('Given no active Builder ticket, when /builder opens, then it says how a ticket gets there, with Start Workflow', async () => {
    serve([]);

    renderPage(<BuilderPage />, { route: BUILDER_PATH, me: meView() });

    await screen.findByText('No ticket in the Builder yet.');
    screen.getByRole('heading', { level: 1, name: 'Builder' });
    expect(screen.getByRole('link', { name: 'Start Workflow' }).getAttribute('href')).toBe(
      pageInTenant(BUILDER_START_PATH),
    );
  });
});

describe('BuilderTicketPage, the page of a Builder ticket', () => {
  test('Given its project’s tickets on a tracker, when its page opens, then the header’s key links to the ticket there, in a new tab (D102)', async () => {
    // given
    serve();
    server.use(get('/projects', [projectView()]));

    // when
    openTicket();

    // then
    const key = await screen.findByRole('link', { name: 'PAYX-1423' });
    expect(key.getAttribute('href')).toBe('https://acme.atlassian.net/browse/PAYX-1423');
    expect(key.getAttribute('target')).toBe('_blank');
  });

  test('Given its planner session waiting for the machine, when its page opens, then the plan Step reads Queued with the reason, on the rail and in its facts (D219)', async () => {
    // given
    const offline = 'Your machine is offline: open Tillerly Desktop on it';
    const waiting = builderTicket({
      id: 'bt-1700',
      key: 'PAYX-1700',
      steps: steps({ plan: 'queued' }, offline),
    });
    serve([waiting]);
    server.use(get(`/builder-tickets/${waiting.id}`, waiting));

    // when
    openTicket(waiting.id);

    // then
    const rail = await screen.findByRole('group', { name: 'The Steps of PAYX-1700' });
    within(rail).getByRole('button', { name: `Plan & revision: Queued — ${offline}` });
    await screen.findByText(`Queued — ${offline}`);
  });

  test('Given QA waiting for the member, when its page opens, then its header, its rail of seven Steps, and the ask card with QA done', async () => {
    // given
    serve();

    // when
    openTicket();

    // then
    await screen.findByRole('heading', { level: 1, name: QA_WAITING.summary });
    screen.getByText('PAYX-1423 · acme-loan-checkout-web');
    const rail = screen.getByRole('group', { name: 'The Steps of PAYX-1423' });
    expect(
      within(rail)
        .getAllByRole('button')
        .map((step) => step.getAttribute('aria-label')),
    ).toEqual([
      'Plan & revision: Done',
      'Publish: Skipped',
      'Resolve: Done',
      'Pull request: Waiting',
      'CI: Done',
      'QA: Needs you',
      'Merged: Not reached',
    ]);
    const ask = screen.getByRole('region', { name: 'QA is waiting for you' });
    within(ask).getByText('The build is green: test the change, then QA done.');
    within(ask).getByRole('button', { name: 'QA done' });
  });

  test('Given QA waiting for the member, when QA done is pressed in the ask card, then QA is done for the ticket', async () => {
    // given
    serve();
    let done = false;
    server.use(
      http.post(apiUrl(`/builder-tickets/${QA_WAITING.id}/qa-done`), () => {
        done = true;
        return HttpResponse.json(QA_WAITING);
      }),
    );
    openTicket();

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'QA done' }));

    // then
    await expect.poll(() => done).toBe(true);
  });

  test("Given its resolver's session in the person's own tenant, its log deleted by their retention, when the page opens, then the stream says the retention is theirs (D174)", async () => {
    // given
    serve();
    const gone = runDetail('run-1', 'succeeded');
    gone.logRemovedAt = '2026-11-28T10:00:00.000Z';
    server.use(get(`/builder-tickets/${WITH_SESSION.id}`, WITH_SESSION), get('/runs/run-1', gone));

    // when
    renderPage(
      <TooltipProvider>
        <BuilderTicketPage id={WITH_SESSION.id} />
      </TooltipProvider>,
      {
        route: `/t/tenant-ada/builder/${WITH_SESSION.id}`,
        path: '/t/:tenantId/builder/:id',
        me: meView(),
      },
    );

    // then
    await screen.findByText('Its log was deleted by your log retention.');
  });

  test('Given a resolver at work, when the page opens, then the stream shows its session condensed — no line of the harness, a message by its first line, a failure — and links the run', async () => {
    // given
    serve();
    serveSession();

    // when
    openTicket();

    // then
    const stream = await screen.findByRole('list', { name: 'What Resolve did' });
    await within(stream).findByText('I read the rounding first.');
    expect(
      within(stream)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([
      '11:41:00I read the rounding first.',
      '11:41:00Bash: npm test -- installments',
      '11:41:00npm test: 1 failed',
    ]);
    expect(screen.getByRole('link', { name: 'Open the session' }).getAttribute('href')).toBe(
      pageInTenant('/runs/run-1'),
    );
  });

  test('Given a Step chosen on the rail with no session of its own, when it is pressed, then the URL keeps it and the stream shows its facts and what happened', async () => {
    // given
    serve();
    const { router } = openTicket();

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'CI: Done' }));

    // then
    expect(router.state.location.search).toBe('?step=ci');
    expect(screen.getByRole('button', { name: 'CI: Done' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    screen.getByText('What happened');
    screen.getByText('Nothing has happened yet.');
  });

  test('Given the flow shown, when the box of a Step is chosen on the canvas, then the dialog closes on it, the stream showing that Step (D141)', async () => {
    // given
    serve();
    const { router } = openTicket();
    await userEvent.click(await screen.findByRole('button', { name: 'Show the flow' }));
    await screen.findByRole('dialog', { name: 'The flow of PAYX-1423' });

    // when
    // The box on the canvas (React Flow names each node by its id), clicked without a mousedown:
    // d3-zoom reads the event's window on mousedown, which user-event leaves null in jsdom.
    fireEvent.click(await screen.findByTestId('rf__node-plan'));

    // then
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.search).toBe('?step=plan');
  });

  test('Given a narrow window, when Details is pressed, then the checks of its head commit and the session of the Step open in a sheet', async () => {
    // given
    serve();
    openTicket();

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));

    // then
    const details = await screen.findByRole('dialog', { name: 'Details of PAYX-1423' });
    const checks = within(details).getAllByRole('listitem');
    expect(checks.map((check) => check.textContent)).toEqual([
      'CIDoneNo commit yet',
      'QANeeds youNo commit yetQA done',
    ]);
    await userEvent.click(within(details).getByRole('tab', { name: 'Run' }));
    within(details).getByText('No session worked on QA.');
  });

  test('Given its pull request open and QA waiting, when the page opens, then it offers QA done first and Read the comments beside it, which asks Resume of its Delivery ticket', async () => {
    // given
    const reviewed = builderTicket({
      id: QA_WAITING.id,
      currentStep: 'pull_request',
      steps: QA_WAITING.steps,
      deliveryTicket: { id: 'ticket-1423', resumeAs: 'review' },
    });
    const resumed: string[] = [];
    serve();
    server.use(
      get(`/builder-tickets/${QA_WAITING.id}`, reviewed),
      http.post(apiUrl('/tickets/:id/resume'), ({ params }) => {
        resumed.push(String(params.id));
        return HttpResponse.json({ runId: 'run-review' });
      }),
    );
    openTicket();

    // when
    await screen.findByRole('button', { name: 'QA done' });
    await userEvent.click(screen.getByRole('button', { name: 'Read the comments' }));

    // then
    await vi.waitFor(() => expect(resumed).toEqual(['ticket-1423']));
  });

  test('Given its pull request waiting on the reviewers and nothing asking, when the page opens, then its foot offers Read the comments, which asks Resume of its Delivery ticket', async () => {
    // given
    const inReview = builderTicket({
      id: QA_WAITING.id,
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'skipped',
        resolve: 'done',
        pull_request: 'waiting',
        ci: 'running',
      }),
      deliveryTicket: { id: 'ticket-1423', resumeAs: 'review' },
    });
    const resumed: string[] = [];
    serve();
    server.use(
      get(`/builder-tickets/${QA_WAITING.id}`, inReview),
      http.post(apiUrl('/tickets/:id/resume'), ({ params }) => {
        resumed.push(String(params.id));
        return HttpResponse.json({ runId: 'run-review' });
      }),
    );
    openTicket();

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'Read the comments' }));

    // then
    expect(screen.queryByRole('region', { name: /waiting for you|failed/ })).toBeNull();
    await vi.waitFor(() => expect(resumed).toEqual(['ticket-1423']));
  });

  test('Given a red build, when Fix the build is pressed in the ask card, then the Builder ticket is read again, so it cannot be pressed twice', async () => {
    // given
    const red = builderTicket({
      id: QA_WAITING.id,
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'skipped',
        resolve: 'done',
        pull_request: 'waiting',
        ci: 'failed',
      }),
      deliveryTicket: { id: 'ticket-1423', resumeAs: 'fix_build' },
    });
    const fixing = builderTicket({
      id: QA_WAITING.id,
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'skipped',
        resolve: 'done',
        pull_request: 'waiting',
        ci: 'running',
      }),
      deliveryTicket: { id: 'ticket-1423', resumeAs: null },
    });
    let resumes = 0;
    serve();
    server.use(
      http.get(apiUrl(`/builder-tickets/${QA_WAITING.id}`), () =>
        HttpResponse.json(resumes === 0 ? red : fixing),
      ),
      http.post(apiUrl('/tickets/ticket-1423/resume'), () => {
        resumes += 1;
        return HttpResponse.json({ runId: 'run-fix' });
      }),
    );
    openTicket();
    await screen.findByRole('region', { name: 'CI failed' });

    // when
    await userEvent.click(screen.getByRole('button', { name: 'Fix the build' }));

    // then
    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Fix the build' })).toBeNull(),
    );
    expect(resumes).toBe(1);
  });

  test('Given a ticket a resolver is working on, when Cancel is chosen in its menu and confirmed, then it is cancelled, and nothing is sent before the confirmation', async () => {
    // given
    serve([RESOLVING]);
    server.use(get(`/builder-tickets/${RESOLVING.id}`, RESOLVING));
    let cancelled: string | null = null;
    server.use(
      http.delete(apiUrl(`/builder-tickets/${RESOLVING.id}`), () => {
        cancelled = RESOLVING.id;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = openTicket(RESOLVING.id);

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'More actions on PAYX-1600' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Cancel the ticket…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel PAYX-1600?' });
    expect(cancelled).toBeNull();
    within(dialog).getByRole('button', { name: 'Keep it' });
    within(dialog).getByText(
      'Its sessions stop, its plan is deleted, and its resolver lets it go. Its branch, its pull request and its status on the tracker stay as they are. The ticket can then start again.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel ticket' }));

    // then
    await expect.poll(() => cancelled).toBe(RESOLVING.id);
    await waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant(BUILDER_PATH)));
  });

  test('Given a ticket of a plan of Plans, when Cancel is chosen in its menu, then the dialog says the plan keeps it and does not start it again (D80)', async () => {
    // given
    const planned = plannedBuilderTicket();
    server.use(get(`/builder-tickets/${planned.id}`, planned));
    openTicket(planned.id);

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'More actions on PAYX-1502' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Cancel the ticket…' }));

    // then
    const dialog = await screen.findByRole('alertdialog', { name: 'Cancel PAYX-1502?' });
    within(dialog).getByText(
      'Its sessions stop and its resolver lets it go. Its plan keeps it and does not start it again: Start again on the plan puts it back. Its branch, its pull request and its status on the tracker stay as they are.',
    );
  });

  test('Given a ticket of a plan of Plans, when its page opens, then it names its T<N> and links its plan', async () => {
    // given
    const planned = plannedBuilderTicket();
    server.use(get(`/builder-tickets/${planned.id}`, planned));

    // when
    openTicket(planned.id);

    // then
    const plan = await screen.findByRole('link', { name: 'Plan duration in the drawer' });
    expect(plan.getAttribute('href')).toBe(pageInTenant(planPath('plan-drawer')));
    expect(plan.parentElement?.textContent).toBe('T2 of Plan duration in the drawer');
  });

  test('Given a plan whose title reads as markup, when the page of one of its tickets opens, then the title is shown as written, all of it the link to the plan', async () => {
    // given
    const title = 'Fix <strong>auth</strong> and <plan>x</plan>';
    const planned = plannedBuilderTicket({
      planTicket: { planId: 'plan-drawer', position: 2, planTitle: title },
    });
    server.use(get(`/builder-tickets/${planned.id}`, planned));

    // when
    openTicket(planned.id);

    // then
    const plan = await screen.findByRole('link', { name: title });
    expect(plan.textContent).toBe(title);
    expect(plan.querySelector('strong, a')).toBeNull();
    expect(plan.parentElement?.textContent).toBe(`T2 of ${title}`);
  });
});

describe("BuilderTicketPage, a colleague's Builder ticket", () => {
  test("Given a colleague's ticket waiting for QA, when its page opens, then it says whose it is and that only they act on its Steps, with no QA done and no Cancel", async () => {
    // given
    server.use(
      get(
        `/builder-tickets/${QA_WAITING.id}`,
        builderTicket({
          id: QA_WAITING.id,
          owner: BEA,
          currentStep: QA_WAITING.currentStep,
          steps: QA_WAITING.steps,
        }),
      ),
    );

    // when
    openTicket();

    // then
    await screen.findByText("Bea's Builder ticket: only they act on its Steps.");
    expect(screen.queryByRole('button', { name: 'QA done' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'More actions on PAYX-1423' }));
    await screen.findByRole('menuitem', { name: 'Reassign…' });
    expect(screen.queryByRole('menuitem', { name: 'Cancel the ticket…' })).toBeNull();
  });

  test("Given Bea's ticket Ada may not reassign, when its page opens, then its header has no menu", async () => {
    // given
    const theirs = builderTicket({
      id: 'bt-1700',
      key: 'PAYX-1700',
      owner: BEA,
      reassignable: false,
    });
    server.use(get(`/builder-tickets/${theirs.id}`, theirs));

    // when
    openTicket(theirs.id);

    // then
    await screen.findByRole('heading', { level: 1, name: theirs.summary });
    expect(screen.queryByRole('button', { name: 'More actions on PAYX-1700' })).toBeNull();
  });
});

describe('BuilderTicketPage, Reassign (D59)', () => {
  test("Given a Builder ticket's page, when Ada may reassign it, then its menu offers Reassign…, which opens the dialog of its plan, and focus goes back to the menu when it is cancelled", async () => {
    // given
    serve();
    server.use(
      get(`/plans/${QA_WAITING.planId ?? ''}/assignees`, planAssignees({ title: 'Its own plan' })),
    );
    openTicket();
    const menu = await screen.findByRole('button', { name: 'More actions on PAYX-1423' });

    // when
    await userEvent.click(menu);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Reassign…' }));

    // then
    const dialog = await screen.findByRole('dialog', { name: 'Reassign the plan' });
    await within(dialog).findByText('Its own plan');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(document.activeElement).toBe(menu));
  });

  test("Given a planned ticket's page, when Ada may reassign it, then its menu says that its whole plan moves", async () => {
    // given
    const planned = plannedBuilderTicket();
    server.use(
      get(`/builder-tickets/${planned.id}`, planned),
      get('/plans/plan-drawer/assignees', planAssignees({ title: 'Plan duration in the drawer' })),
    );
    openTicket(planned.id);

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'More actions on PAYX-1502' }));

    // then
    await screen.findByRole('menuitem', { name: 'Reassign its plan…' });
    expect(screen.queryByRole('menuitem', { name: 'Reassign…' })).toBeNull();
  });
});

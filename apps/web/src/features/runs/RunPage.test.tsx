import { askedStop, failedStop } from '@/mocks/fixtures/delivery';
import { INTERNAL_ERROR } from '@tillerly/contracts/common/common.constants';
import { RUNNER_DISCONNECTED } from '@tillerly/contracts/runs/runs.constants';
import type {
  RunPromptView,
  RunDetailView,
  RunLogView,
  RunSandboxView,
  RunView,
} from '@tillerly/contracts/runs/views/views.types';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { date, dollar, duration } from '@tillerly/ui/lib/format/format';
import { FAST_MS, WATCHED_MS } from '@/lib/query/cadences';
import { ADA, BEA, meView } from '@/mocks/fixtures/members';
import { permissionRequestView } from '@/mocks/fixtures/permission-requests';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage, renderRoutes, pageInTenant } from '@/test/render';
import { stubDesktopBridge } from '@/test/desktop-bridge';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { RunList } from './components/RunList';
import { RUN_ROUTE, runPath } from '@/lib/pages/paths/runs';
import { RunPage } from './RunPage';
import type { Page } from '@tillerly/contracts/common/common.types';

// A session's page through the router, MSW answering with the contract's types and the real
// English bundle (jsdom's window is narrow, so the details are the sheet Details opens): the header
// and the log — live, filtered, deleted by the log retention (D119), read only after its last line,
// once more when the session ends —, a session waiting and why, a Runner not connected, a refusal
// and a failed refresh; Stop and Cancel asking first, refused, and none on a colleague's session;
// the detail pane's facts, denied tools, Permission requests (D154), destinations (D133) and Why it
// stopped (D159); and `RunList`, the sessions of its plan or its ticket beside it.
const QUEUED_AT = '2026-10-01T12:05:00.000Z';

// A session's prompt when a test says nothing of it: the Default prompt, with its revisions.
const DEFAULT_PROMPT: RunPromptView = {
  kind: 'default',
  coreRevision: 'core-1',
  instructionsRevision: 'instructions-1',
};
const BLOCKED = 'The Bitbucket credential expired on 5 Oct 2026: renew it on the Connectors page';
const STALE = 'Could not refresh: what is shown may not be current.';
const SUMMARY =
  'Fixed the rounding of the last installment in InstallmentPlan.split, so that the installments always add up to the order total.';

// A resolver's session on PAYX-1423, running unless told otherwise: every field written, the ones
// a test names given.
const session = ({
  id = 'run-1',
  owner = ADA,
  actorType = 'resolver',
  slotName = 'Resolver 2',
  projectId = 'project-1',
  projectName = 'acme-loan-checkout-web',
  planId = null,
  planTitle = null,
  trigger = 'manual',
  status = 'running',
  blockedReason = null,
  startedAt = '2026-10-01T12:05:12.000Z',
  finishedAt = null,
  durationMs = null,
  costUsd = null,
  error = null,
  summary = null,
  permissionDenials = [],
  logRemovedAt = null,
  sandbox = null,
  sandboxed = true,
  refusedFolders = [],
  planTicketId = null,
  stop = null,
  prompt = DEFAULT_PROMPT,
}: Partial<RunDetailView> = {}): RunDetailView => ({
  id,
  owner,
  actorType,
  slot: 2,
  slotName,
  projectId,
  projectName,
  planId,
  planTitle,
  targetTicketKey: 'PAYX-1423',
  followUpTicketKey: null,
  trigger,
  status,
  blockedReason,
  model: 'claude-opus-4-6',
  queuedAt: QUEUED_AT,
  startedAt,
  finishedAt,
  durationMs,
  numTurns: null,
  costUsd,
  error,
  ticketKeys: ['PAYX-1423'],
  harnessKey: 'claude-code',
  harnessVersion: '2.1.280',
  prompt,
  summary,
  permissionDenials,
  removedAt: null,
  logRemovedAt,
  sandbox,
  sandboxed,
  refusedFolders,
  planTicketId,
  stop,
});

const RUNNING = session();

const SUCCEEDED = session({
  status: 'succeeded',
  finishedAt: '2026-10-01T12:08:32.000Z',
  durationMs: 200_000,
  costUsd: 0.42,
  summary: SUMMARY,
});

const line = (
  seq: number,
  kind: RunLogView['kind'],
  message: string,
  detail: string | null = null,
): RunLogView => ({ seq, at: '2026-10-01T12:05:12.000Z', kind, nested: false, message, detail });

// The item of a list a test reads by its place, there by construction: a list too short fails the test.
const itemOf = <T,>(items: readonly T[], index: number): T => {
  const item = items.at(index);
  if (item === undefined) {
    throw new Error(`No item ${index} in a list of ${items.length}`);
  }
  return item;
};

const LINES: RunLogView[] = [
  line(1, 'system', 'Resolver 2 starting on acme-loan-checkout-web · implements PAYX-1423'),
  line(
    2,
    'tool',
    'Bash: npm test -- installments',
    'npm test -- --run src/checkout/installments.test.ts --reporter verbose',
  ),
];

const RESULT = line(3, 'result', '■ Finished in 3m 20s · 42 turns · $0.42');

// The log of a session as GET /runs/:id/logs answers it: the lines after `afterSeq`. Every request
// is remembered by the sequence number it asked after.
const serveLog = (id: string, lines: () => RunLogView[]) => {
  const asked: number[] = [];
  server.use(
    http.get(apiUrl(`/runs/${id}/logs`), ({ request }) => {
      const afterSeq = Number(new URL(request.url).searchParams.get('afterSeq'));
      asked.push(afterSeq);
      return HttpResponse.json<RunLogView[]>(lines().filter((each) => each.seq > afterSeq));
    }),
  );
  return asked;
};

const serveRun = (run: RunDetailView, lines: RunLogView[] = LINES) => {
  server.use(get<RunDetailView>(`/runs/${run.id}`, run));
  return serveLog(run.id, () => lines);
};

const openRun = () => renderPage(<RunPage id="run-1" />, { me: meView() });

// The detail pane, a sheet in jsdom's narrow window: opened by Details.
const openDetails = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Details' }));
  return within(await screen.findByRole('dialog', { name: 'Session' }));
};

afterEach(() => {
  vi.useRealTimers();
});

// Ada asks: the work of the fixtures is hers (D69). Her sessions asked her nothing, unless a
// test says otherwise (D154).
beforeEach(() => {
  server.use(get('/me', meView()), get('/permission-requests', []));
});

describe('RunPage, the header and the log', () => {
  test('Given a running session, when its page opens, then its header leads to the Builder and names its ticket and slot, Running, Stop, and its log is live', async () => {
    serveRun(RUNNING);

    openRun();

    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.textContent).toBe('Builder/PAYX-1423/Resolver 2');
    expect(within(heading).getByRole('link', { name: 'Builder' }).getAttribute('href')).toBe(
      pageInTenant('/builder'),
    );
    screen.getByText('Running');
    await screen.findByRole('button', { name: 'Stop' });
    await screen.findByText('2 lines · live');
    screen.getByText(itemOf(LINES, 0).message);
  });

  test('Given a planner session that failed, when its page opens, then its header leads to Plans and links its plan, and it says why it failed', async () => {
    const error = 'The harness exited with code 1 without a result: Error: 429 rate limited';
    serveRun(
      session({
        actorType: 'planner',
        slotName: 'Planner',
        projectId: null,
        projectName: null,
        planId: 'plan-7',
        planTitle: 'Split the installments service',
        status: 'failed',
        error,
      }),
    );

    openRun();

    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.textContent).toBe('Plans/Split the installments service/Planner');
    expect(
      within(heading)
        .getByRole('link', { name: 'Split the installments service' })
        .getAttribute('href'),
    ).toBe(pageInTenant('/plans/plan-7'));
    const notice = screen.getByRole('alert');
    within(notice).getByText('Failed');
    within(notice).getByText(error);
  });

  test('Given a log with a tool call and a failure, when Failures is chosen, then only the failure is shown, each filter with its count, the choice in the URL', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED, LINES.concat(line(3, 'tool_error', '✗ npm test: 2 failed')));
    const { router } = openRun();
    const failures = await screen.findByRole('radio', { name: /^Failures/ });
    expect(screen.getByRole('radio', { name: /^Tool calls/ }).textContent).toBe('Tool calls1');
    expect(failures.textContent).toBe('Failures1');

    await user.click(failures);

    screen.getByText('✗ npm test: 2 failed');
    expect(screen.queryByText(itemOf(LINES, 0).message)).toBeNull();
    expect(router.state.location.search).toBe('?lines=failures');
    screen.getByText('3 lines');
  });

  test('Given a log with no failure, when Failures is chosen, then it says no line is of that kind', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED);
    openRun();

    await user.click(await screen.findByRole('radio', { name: /^Failures/ }));

    screen.getByText('No line of this kind.');
  });

  test("Given a session whose log the organization's log retention deleted, when its page opens, then it says when, its cost and final report stay, and no line is asked for (D119)", async () => {
    const user = userEvent.setup();
    const deletedAt = '2026-11-28T10:00:00.000Z';
    const asked = serveRun(
      session({
        status: 'succeeded',
        costUsd: 0.42,
        summary: SUMMARY,
        logRemovedAt: deletedAt,
      }),
      [],
    );
    openRun();

    await screen.findByText(
      `This session's log was deleted on ${date(deletedAt)}, after the organization's log retention. Its status, cost and final report stay.`,
    );
    const details = await openDetails(user);

    details.getByText(dollar(0.42));
    details.getByText(SUMMARY);
    expect(asked).toEqual([]);
  });

  test("Given a session in the person's own tenant whose log their retention deleted, when its page opens, then it says the retention is theirs, naming no organization (D174)", async () => {
    const deletedAt = '2026-11-28T10:00:00.000Z';
    serveRun(session({ status: 'succeeded', logRemovedAt: deletedAt }), []);
    renderPage(<RunPage id="run-1" />, {
      route: '/t/tenant-ada/runs/run-1',
      path: '/t/:tenantId/runs/:id',
      me: meView(),
    });

    await screen.findByText(
      `This session's log was deleted on ${date(deletedAt)}, after your log retention. Its status, cost and final report stay.`,
    );
    expect(screen.queryByText(/organization/)).toBeNull();
  });

  test('Given a queued session with a blocked reason, when its page opens, then it says it is waiting and why, and offers Cancel', async () => {
    serveRun(session({ status: 'queued', startedAt: null, blockedReason: BLOCKED }), []);

    openRun();

    await screen.findByText(BLOCKED);
    expect(screen.getAllByText('Waiting')).toHaveLength(2);
    expect(screen.queryByText('Queued')).toBeNull();
    await screen.findByRole('button', { name: 'Cancel' });
    await screen.findByText('No output yet.');
  });

  test('Given a running session whose Runner is not connected, when its page opens, then it is still running, says why it is unattended, and offers Stop', async () => {
    serveRun(session({ blockedReason: RUNNER_DISCONNECTED }));

    openRun();

    await screen.findByText(RUNNER_DISCONNECTED);
    screen.getByText('Running');
    screen.getByText('Waiting');
    await screen.findByRole('button', { name: 'Stop' });
  });

  test('Given a session the API does not know, when its page opens, then the refusal is shown and nothing else', async () => {
    server.use(
      http.get(apiUrl('/runs/run-404'), () =>
        refusal(404, { code: 'RUN_NOT_FOUND', message: 'Run run-404 not found' }),
      ),
    );

    renderPage(<RunPage id="run-404" />, { me: meView() });

    await screen.findByText('Run run-404 not found');
    expect(screen.queryByRole('heading')).toBeNull();
  });

  test('Given a running session on screen, when a refresh fails, then the page stays and says it may not be current', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serveRun(RUNNING);
    openRun();
    await screen.findByRole('heading', { level: 1 });

    server.use(http.get(apiUrl('/runs/run-1'), () => refusal(500, INTERNAL_ERROR)));
    await vi.advanceTimersByTimeAsync(FAST_MS);

    await screen.findByText(STALE);
    screen.getByRole('heading', { level: 1 });
    screen.getByText('Running');
  });

  test('Given a running session, when its log grows, then only the lines after the last one read are asked, and they are appended', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    server.use(get<RunDetailView>('/runs/run-1', RUNNING));
    const log = LINES.slice();
    const asked = serveLog('run-1', () => log);
    openRun();
    await screen.findByText('2 lines · live');

    log.push(line(3, 'text', 'The last installment is rounded down.'));
    await vi.advanceTimersByTimeAsync(WATCHED_MS);

    await screen.findByText('3 lines · live');
    screen.getByText('The last installment is rounded down.');
    expect(asked).toContain(2);
    expect(asked.filter((afterSeq) => afterSeq === 0)).toHaveLength(1);
  });

  test('Given a running session, when it ends, then its log is read once more and shows its last line, no longer live', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // The worst case: the last live read of the log came just before the harness wrote its result
    // line, so the line is there only once the page has seen the session end.
    let ending = false;
    let seenEnded = false;
    server.use(
      http.get(apiUrl('/runs/run-1'), () => {
        seenEnded = ending;
        return HttpResponse.json<RunDetailView>(ending ? SUCCEEDED : RUNNING);
      }),
    );
    serveLog('run-1', () => (seenEnded ? LINES.concat(RESULT) : LINES));
    openRun();
    await screen.findByText('2 lines · live');

    ending = true;
    await vi.advanceTimersByTimeAsync(FAST_MS);

    await screen.findByText(RESULT.message);
    screen.getByText('3 lines');
    screen.getByText('Succeeded');
  });

  test('Given a tool line with its full input, when the member clicks it, then the input opens, and closes on a second click', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED);
    openRun();
    const toolLine = await screen.findByRole('button', { name: /Bash: npm test -- installments/ });

    await user.click(toolLine);
    await screen.findByText(itemOf(LINES, 1).detail ?? '');

    await user.click(toolLine);
    expect(screen.queryByText(itemOf(LINES, 1).detail ?? '')).toBeNull();
  });

  test('Given a session whose log cannot be read, when its page opens, then the log says so and the rest of the page is there', async () => {
    const user = userEvent.setup();
    server.use(get<RunDetailView>('/runs/run-1', SUCCEEDED));
    server.use(http.get(apiUrl('/runs/run-1/logs'), () => refusal(500, INTERNAL_ERROR)));
    openRun();

    await screen.findByText(INTERNAL_ERROR.message);

    (await openDetails(user)).getByText('Final report');
  });
});

describe('RunPage, the Permission requests (D154)', () => {
  test('Given a running session that asked a command, answered once, and a tool still waiting, when its details open, then both are listed with their state, the waiting one with Answer', async () => {
    const user = userEvent.setup();
    serveRun(RUNNING);
    const asked: string[] = [];
    server.use(
      http.get(apiUrl('/permission-requests'), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json([
          permissionRequestView(
            { id: 'request-1', kind: 'command', target: 'gcloud auth list' },
            { status: 'allowed', answer: 'once' },
          ),
          permissionRequestView({
            id: 'request-2',
            kind: 'tool',
            target: 'mcp__claude_ai_Datadog__search_logs',
          }),
        ]);
      }),
    );
    openRun();

    const details = await openDetails(user);
    const listed = within(await details.findByRole('list', { name: 'Permission requests' }));

    const rows = listed.getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('gcloud auth list'),
      expect.stringContaining('mcp__claude_ai_Datadog__search_logs'),
    ]);
    within(rows[0]).getByText('Allowed once');
    expect(within(rows[0]).queryByRole('button', { name: 'Answer' })).toBeNull();
    within(rows[1]).getByText('Waiting for you');
    within(rows[1]).getByRole('button', { name: 'Answer' });
    expect(asked).toContain('?runId=run-1');
  });

  test('Given its requests that cannot be read, when its details open, then the refusal is said under their heading, and the rest is there', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED);
    server.use(http.get(apiUrl('/permission-requests'), () => refusal(500, INTERNAL_ERROR)));
    openRun();

    const details = await openDetails(user);

    await details.findByText(INTERNAL_ERROR.message);
    details.getByRole('heading', { name: 'Permission requests' });
    details.getByText('Final report');
  });

  test('Given a session that asked nothing, when its details open, then its Permission requests say nothing was asked of the viewer', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED);
    openRun();

    const details = await openDetails(user);

    details.getByRole('heading', { name: 'Permission requests' });
    await details.findByText('Nothing asked of you.');
    expect(details.queryByRole('list', { name: 'Permission requests' })).toBeNull();
  });
});

describe('RunPage, Stop', () => {
  test('Given a running session, when the member stops it, then it asks first and sends nothing before; confirmed, the API cancels it and the page shows it cancelled', async () => {
    const user = userEvent.setup();
    let cancelled = false;
    server.use(
      http.get(apiUrl('/runs/run-1'), () =>
        HttpResponse.json<RunDetailView>(
          cancelled
            ? session({
                status: 'cancelled',
                finishedAt: '2026-10-01T12:06:00.000Z',
                error: 'Cancelled from the dashboard',
              })
            : RUNNING,
        ),
      ),
      http.post(apiUrl('/runs/run-1/cancel'), () => {
        cancelled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    serveLog('run-1', () => LINES);
    openRun();

    await user.click(await screen.findByRole('button', { name: 'Stop' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Stop this session?' });
    expect(cancelled).toBe(false);
    await user.click(within(confirm).getByRole('button', { name: 'Stop session' }));

    await screen.findByText('Cancelled from the dashboard');
    expect(cancelled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
  });

  test('Given a queued session, when Cancel is pressed and kept, then nothing is sent', async () => {
    const user = userEvent.setup();
    let asked = false;
    serveRun(session({ status: 'queued', startedAt: null }), []);
    server.use(
      http.post(apiUrl('/runs/run-1/cancel'), () => {
        asked = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openRun();

    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await user.click(
      within(await screen.findByRole('alertdialog', { name: 'Cancel this session?' })).getByRole(
        'button',
        { name: 'Keep it' },
      ),
    );

    expect(asked).toBe(false);
  });

  test('Given a session the API no longer has, when the member stops it, then the refusal is shown beside the button', async () => {
    const user = userEvent.setup();
    serveRun(RUNNING);
    server.use(
      http.post(apiUrl('/runs/run-1/cancel'), () =>
        refusal(404, { code: 'RUN_NOT_FOUND', message: 'Run run-1 not found' }),
      ),
    );
    openRun();

    await user.click(await screen.findByRole('button', { name: 'Stop' }));
    await user.click(await screen.findByRole('button', { name: 'Stop session' }));

    await screen.findByText('Run run-1 not found');
    await screen.findByRole('button', { name: 'Stop' });
  });

  test("Given a colleague's running session, when its page opens, then its facts name its owner and it offers no Stop", async () => {
    const user = userEvent.setup();
    serveRun(session({ owner: BEA }));
    openRun();

    const details = await openDetails(user);

    details.getByText('Owner');
    details.getByText('Bea');
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
  });
});

describe('RunPage, the detail pane', () => {
  test('Given a session that succeeded, when its details open, then its facts: trigger, harness and version, model, started, time, cost, tickets, and its final report; nothing to stop', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED);
    openRun();

    const details = await openDetails(user);

    details.getByText('Started by you');
    details.getByText('claude-code 2.1.280');
    details.getByText('claude-opus-4-6');
    details.getByText(duration(200_000));
    details.getByText(dollar(0.42));
    details.getByText('PAYX-1423');
    details.getByText(SUMMARY);
    // The harness's count of turns is not shown: nothing is decided on it.
    expect(details.queryByText('Turns')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  test.each<[string, RunPromptView, string, string | null]>([
    [
      'a version of its owner’s Custom prompt',
      { kind: 'version', promptId: 'prompt-1', name: 'Careful', number: 3, coreRevision: 'c1' },
      'Careful v3',
      pageInTenant('/prompts/resolver/prompt-1?version=3'),
    ],
    ['a first-version Custom prompt', { kind: 'firstVersion' }, 'Custom (first version)', null],
    ['the Default prompt', DEFAULT_PROMPT, 'Default', null],
  ])(
    'Given a session that ran %s, when its details open, then its Prompt fact says which, a version a link to it',
    async (_, prompt, said, href) => {
      const user = userEvent.setup();
      serveRun(session({ prompt }));
      openRun();

      const details = await openDetails(user);
      const fact = details.getByText('Prompt').nextElementSibling;
      expect(fact?.textContent).toBe(said);
      expect(fact?.querySelector('a')?.getAttribute('href') ?? null).toBe(href);
    },
  );

  test('Given a running session, when its details open, then its cost is the cost so far', async () => {
    const user = userEvent.setup();
    serveRun(RUNNING);
    openRun();

    (await openDetails(user)).getByText('Cost so far');
  });

  test('Given a session the harness refused tools to, when its details open, then they name them and where to allow them', async () => {
    const user = userEvent.setup();
    serveRun(
      session({
        status: 'succeeded',
        permissionDenials: ['mcp__Atlassian__createJiraIssue', 'Bash(git push:*)'],
      }),
    );
    openRun();

    const details = await openDetails(user);

    details.getByText('Tools denied in this session');
    details.getByText('mcp__Atlassian__createJiraIssue, Bash(git push:*)');
    details.getByText('If the agent needs them, allow them on Policies.');
  });
});

const CONFINED: RunSandboxView = {
  mode: 'confined',
  destinations: [
    {
      host: '127.0.0.1',
      port: 5432,
      connections: 1,
      firstAt: '2026-10-01T12:07:00.000Z',
      lastAt: '2026-10-01T12:07:00.000Z',
      refused: 'loopback',
    },
    {
      host: 'registry.npmjs.org',
      port: 443,
      connections: 184,
      firstAt: '2026-10-01T12:05:30.000Z',
      lastAt: '2026-10-01T12:06:10.000Z',
      refused: null,
    },
  ],
  otherDestinations: 0,
};

const endedWith = (sandbox: RunSandboxView | null): RunDetailView =>
  session({ status: 'succeeded', sandbox });

describe('RunPage, the destinations (D133)', () => {
  test('Given a confined session that was refused a destination, when its details open, then the sandbox is Confined and its destinations are listed open, the refused first with its rule', async () => {
    const user = userEvent.setup();
    serveRun(endedWith(CONFINED));
    openRun();

    const details = await openDetails(user);

    details.getByText('Confined');
    details.getByText('Hosts logged. Content never.');
    const rows = details.getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('127.0.0.1:5432'),
      expect.stringContaining('registry.npmjs.org:443'),
    ]);
    within(itemOf(rows, 0)).getByText('the loopback is out of reach');
  });

  test('Given a confined session refused nothing, when its details open, then its destinations wait behind a button, which opens them, and the ones not kept are counted', async () => {
    const user = userEvent.setup();
    serveRun(
      endedWith({
        mode: 'confined',
        destinations: [itemOf(CONFINED.destinations, 1)],
        otherDestinations: 3,
      }),
    );
    openRun();
    const details = await openDetails(user);

    await user.click(details.getByRole('button', { name: 'Show the destination' }));

    details.getByText('registry.npmjs.org:443');
    details.getByText('and 3 more not kept');
  });

  test.each([
    ['a running session', RUNNING, "The sandbox's summary comes when the session ends."],
    [
      'a session whose Runner sent no summary',
      endedWith(null),
      'No summary of the sandbox: the session ended before its machine sent one.',
    ],
    [
      'a session that ran no command',
      endedWith({ mode: 'none', destinations: [], otherDestinations: 0 }),
      'This session runs no command: it has no sandbox.',
    ],
    [
      'a session that reads only',
      endedWith({ mode: 'read_only', destinations: [], otherDestinations: 0 }),
      'No network: this session reaches no host.',
    ],
  ])('Given %s, when its details open, then they say so', async (_case, run, sentence) => {
    const user = userEvent.setup();
    serveRun(run);
    openRun();

    (await openDetails(user)).getByText(sentence);
  });

  test('Given a triage’s session, which runs no command, ended before its machine sent a summary, when its details open, then no Sandbox fact nor Destinations is shown', async () => {
    const user = userEvent.setup();
    serveRun(
      session({ actorType: 'triage', status: 'succeeded', sandbox: null, sandboxed: false }),
    );
    openRun();

    const details = await openDetails(user);

    expect(details.queryByText('Sandbox')).toBeNull();
    expect(details.queryByText('Destinations')).toBeNull();
    expect(
      details.queryByText(
        'No summary of the sandbox: the session ended before its machine sent one.',
      ),
    ).toBeNull();
    details.getByText('Started');
  });
});

// The sessions of the list, as GET /runs answers them, every query remembered.
const serveScope = (items: RunView[]) => {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl('/runs'), ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json<Page<RunView>>({ items, next: null });
    }),
  );
  return asked;
};

const openList = (id = 'run-1') =>
  renderRoutes(
    [
      {
        path: RUN_ROUTE,
        element: (
          <SidebarProvider>
            <RunList />
          </SidebarProvider>
        ),
      },
    ],
    runPath(id),
    meView(),
  );

describe('RunList, the sessions beside one in the sidebar', () => {
  test('Given a planner session, when its page is open, then the sidebar lists the sessions of its plan, the current one marked — aria-current and the active entry —, each with its slot and what it cost', async () => {
    const plan = session({
      actorType: 'planner',
      slotName: 'Planner',
      planId: 'plan-7',
      planTitle: 'Refunds',
      status: 'succeeded',
      costUsd: 3.1,
      finishedAt: '2026-10-01T12:08:32.000Z',
    });
    serveRun(plan);
    const asked = serveScope([plan, session({ id: 'run-2', planId: 'plan-7' })]);

    openList();

    const list = await screen.findByRole('navigation', { name: 'Sessions' });
    await within(list).findByText('Sessions of Refunds');
    const current = await within(list).findByRole('link', { name: /Planner/ });
    expect(current.getAttribute('aria-current')).toBe('page');
    expect(current.getAttribute('data-active')).toBe('true');
    expect(current.textContent).toContain(dollar(3.1));
    const other = within(list).getByRole('link', { name: /Resolver 2.*Running/ });
    expect(other.getAttribute('data-active')).toBe('false');
    expect(asked).toEqual(['?planId=plan-7']);
  });

  test('Given a resolver session of no plan, when its page is open, then the sidebar asks for the sessions of its ticket', async () => {
    serveRun(RUNNING);
    const asked = serveScope([RUNNING]);

    openList();

    await screen.findByText('Sessions of PAYX-1423');
    expect(asked).toEqual(['?ticketKey=PAYX-1423']);
  });

  test('Given a page that is no session, when the sidebar is drawn, then it has no sessions', () => {
    renderRoutes(
      [
        {
          path: '/work',
          element: (
            <SidebarProvider>
              <RunList />
            </SidebarProvider>
          ),
        },
      ],
      '/work',
      meView(),
    );

    expect(screen.queryByRole('navigation', { name: 'Sessions' })).toBeNull();
  });
});

describe('RunPage, Why it stopped (D159)', () => {
  test('Given a resolver session that stopped with two questions, one answered, when its detail is opened, then Why it stopped says what it tried, the answer given, and that the other waits, with the way to Work', async () => {
    const user = userEvent.setup();
    const stop = askedStop('ha-stopped');
    const answered = itemOf(stop.questions, 0);
    answered.answer = "EUR, the account's";
    answered.answeredAt = '2026-11-21T14:02:00.000Z';
    serveRun(session({ status: 'succeeded', stop }));
    openRun();

    const details = await openDetails(user);

    details.getByRole('heading', { name: 'Why it stopped' });
    details.getByText(stop.tried ?? '');
    details.getByText(/Answered: EUR, the account's/);
    details.getByText('Waiting for your answer');
    expect(details.getByRole('link', { name: 'Answer in Work' }).getAttribute('href')).toBe(
      pageInTenant('/work/ha-stopped'),
    );
  });

  test('Given a resolver session whose harness did not start, when its detail is opened, then Why it stopped says so in a sentence and leads to Settings › Harness, and lists no question', async () => {
    const user = userEvent.setup();
    serveRun(session({ status: 'failed', stop: failedStop('ha-failed') }));
    openRun();

    const details = await openDetails(user);

    const stopped = within(details.getByRole('region', { name: 'Why it stopped' }));
    stopped.getByText('Its harness did not start on this machine.');
    expect(
      stopped.getByRole('link', { name: 'Fix it on Settings › Harness' }).getAttribute('href'),
    ).toBe(pageInTenant('/settings/harness'));
    expect(stopped.queryByRole('list')).toBeNull();
  });

  test('Given a session that did not stop, when its detail is opened, then there is no Why it stopped', async () => {
    const user = userEvent.setup();
    serveRun(SUCCEEDED);
    openRun();

    const details = await openDetails(user);

    expect(details.queryByRole('heading', { name: 'Why it stopped' })).toBeNull();
  });
});

describe('RunPage, the folders it was refused (D206)', () => {
  const LINK = { kind: 'link' as const, path: '/Users/ada/shop/shared' };
  const CACHE = { kind: 'cache' as const, path: '/Users/ada/.m2/repository' };
  const ALLOW_LINK = `Allow this folder: ${LINK.path}`;
  const ALLOW_CACHE = `Allow this folder: ${CACHE.path}`;
  const RESTARTED = 'Its ticket starts again: a new session is queued.';

  // What the page asked the API to start again.
  const servedRestarts = () => {
    const asked: string[] = [];
    server.use(
      http.post(apiUrl('/tickets/ticket-pay-8/resume'), () => {
        asked.push('resume');
        return HttpResponse.json({ runId: 'run-2' });
      }),
    );
    return asked;
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('Given a session refused two folders in the application, when each is allowed there, then the link is sent by itself, and the ticket starts again once, after the second', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(desktopMachine());
    const restarts = servedRestarts();
    serveRun(
      session({ status: 'failed', stop: failedStop('ha-1'), refusedFolders: [LINK, CACHE] }),
    );
    openRun();
    const details = await openDetails(user);

    await user.click(details.getByRole('button', { name: ALLOW_LINK }));
    await details.findByText('Allowed from the next session');
    expect(restarts).toEqual([]);
    expect(details.queryByRole('button', { name: ALLOW_LINK })).toBeNull();

    await user.click(details.getByRole('button', { name: ALLOW_CACHE }));
    await details.findByText(RESTARTED);

    expect(bridge.asked.changes).toEqual([
      { kind: 'allow_link_folder', link: LINK.path },
      { kind: 'add_cache', path: CACHE.path },
    ]);
    expect(restarts).toEqual(['resume']);
  });

  test('Given a planned ticket refused at its first start, which no resolver holds, when its folder is allowed, then it is started again on its plan', async () => {
    const user = userEvent.setup();
    stubDesktopBridge(desktopMachine());
    const started: string[] = [];
    server.use(
      http.post(apiUrl('/plans/plan-1/tickets/plan-ticket-1/implement'), () => {
        started.push('plan-ticket-1');
        return new HttpResponse(null, { status: 202 });
      }),
    );
    const stop = failedStop('ha-1');
    stop.ticketId = null;
    serveRun(
      session({
        status: 'failed',
        stop,
        planId: 'plan-1',
        planTicketId: 'plan-ticket-1',
        refusedFolders: [LINK],
      }),
    );
    openRun();
    const details = await openDetails(user);

    await user.click(details.getByRole('button', { name: ALLOW_LINK }));

    await details.findByText(RESTARTED);
    expect(started).toEqual(['plan-ticket-1']);
  });

  test('Given a folder not confirmed in the application, then nothing was changed, it can be asked again, and nothing starts', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(desktopMachine());
    bridge.done = false;
    const restarts = servedRestarts();
    serveRun(session({ status: 'failed', stop: failedStop('ha-1'), refusedFolders: [LINK] }));
    openRun();
    const details = await openDetails(user);

    await user.click(details.getByRole('button', { name: ALLOW_LINK }));

    await details.findByText('Nothing was changed.');
    expect(details.getByRole('button', { name: ALLOW_LINK })).toHaveProperty('disabled', false);
    expect(restarts).toEqual([]);
  });

  test('Given a ticket taken up while the dialog was open, when the folder is allowed, then the session is read again and nothing starts', async () => {
    const user = userEvent.setup();
    stubDesktopBridge(desktopMachine());
    const restarts = servedRestarts();
    serveRun(session({ status: 'failed', stop: failedStop('ha-1'), refusedFolders: [LINK] }));
    openRun();
    const details = await openDetails(user);
    const done = failedStop('ha-1');
    done.open = false;
    serveRun(session({ status: 'failed', stop: done, refusedFolders: [LINK] }));

    await user.click(details.getByRole('button', { name: ALLOW_LINK }));

    await details.findByText('Allowed from the next session');
    expect(details.queryByText(RESTARTED)).toBeNull();
    expect(restarts).toEqual([]);
  });

  test('Given a ticket the API does not start again, when the folder is allowed, then it stays allowed and the refusal is said', async () => {
    const user = userEvent.setup();
    stubDesktopBridge(desktopMachine());
    server.use(
      http.post(apiUrl('/tickets/ticket-pay-8/resume'), () =>
        refusal(409, { code: 'UNKNOWN_HERE', message: 'Its project is turned off' }),
      ),
    );
    serveRun(session({ status: 'failed', stop: failedStop('ha-1'), refusedFolders: [LINK] }));
    openRun();
    const details = await openDetails(user);

    await user.click(details.getByRole('button', { name: ALLOW_LINK }));

    await details.findByText(/Its project is turned off/);
    details.getByText('Allowed from the next session');
  });

  test('Given a browser, then the folders are listed with where they are allowed, and no button', async () => {
    const user = userEvent.setup();
    const stop = failedStop('ha-1');
    stop.failureKind = 'job_refused';
    serveRun(session({ status: 'failed', stop, refusedFolders: [LINK] }));
    openRun();
    const details = await openDetails(user);

    const refused = within(details.getByRole('region', { name: 'Refused folders' }));
    refused.getByText(LINK.path);
    // Why it stopped agrees: not a job it could not read, which an update would fix.
    details.getByText('Its machine did not start it: why is said above.');
    refused.getByText('Open this page in Tillerly Desktop on that machine to allow them.');
    expect(refused.queryByRole('button')).toBeNull();
  });

  test('Given a colleague’s session, or one refused nothing, then no folder is offered', async () => {
    const user = userEvent.setup();
    stubDesktopBridge(desktopMachine());
    serveRun(
      session({
        owner: { id: 'member-grace', name: 'Grace' },
        status: 'failed',
        refusedFolders: [LINK],
      }),
    );
    openRun();
    const details = await openDetails(user);

    expect(details.queryByRole('region', { name: 'Refused folders' })).toBeNull();
  });
});

import type { UpdateProjectBody, ProjectView } from '@tillerly/contracts/projects/projects.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { describe, expect, test, beforeEach } from 'vitest';
import { ADA, BEA, meView } from '@/mocks/fixtures/members';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { DATADOG_LOGS, JIRA_TICKETS, projectView } from '@/mocks/fixtures/workspace';
import { TriageList } from './components/TriageList';
import { TRIAGE_PATH, TRIAGE_RUN_ROUTE, triagePath } from '@/lib/pages/paths/triage';
import { TriagePage } from './TriagePage';
import type { Page as ApiPage } from '@tillerly/contracts/common/common.types';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

// The Triage page over the API's answers mocked: the enabled projects with the member's schedule of
// each — set, refused and toasted — and how far back a triage reads (D60); the triages run in the
// sidebar, the one chosen and Delete (D69); New triage queued or refused; the API failing.

// A project's triage, as the API answers it with the project.
type TriageView = ProjectView['triage'];

const INTERNAL_ERROR = { code: 'INTERNAL', message: 'Internal error' };

const triageOf = ({
  everyHours = null,
  maxWindowHours = 24,
  active = null,
}: Partial<TriageView> = {}): TriageView => ({
  everyHours,
  maxWindowHours,
  nextRunAt: null,
  lastRunAt: null,
  active,
});

const withLogs = (id: string, name: string, triage: TriageView): ProjectView =>
  projectView({
    id,
    name,
    connectors: { tickets: JIRA_TICKETS, documentation: null, logs: DATADOG_LOGS },
    triage,
  });

// Its errors read by Datadog, a triage every 4 hours, and one running now.
const CHECKOUT = withLogs(
  'project-checkout',
  'acme-loan-checkout-web',
  triageOf({
    everyHours: 4,
    active: {
      runId: 'run-now',
      trigger: 'manual',
      status: 'running',
      since: '2026-10-06T10:42:00.000Z',
    },
  }),
);

// Its logs read, its triage off reading 4 hours back, none running.
const PAYMENTS = withLogs('project-payments', 'acme-payments', triageOf({ maxWindowHours: 4 }));

// No logs: no triage can read it, its schedule is disabled.
const WORKER = projectView({ id: 'project-worker', name: 'acme-worker' });

// Disabled: not listed.
const ARCHIVE = projectView({ id: 'project-archive', name: 'acme-archive', enabled: false });

const triageRun = ({
  id = 'run-1',
  owner = ADA,
  trigger = 'schedule',
  status = 'succeeded',
  finishedAt = '2026-10-06T08:06:05.000Z',
  durationMs = 360_000,
  costUsd = 0.41,
  bugs = ['PAYX-1998', 'PAYX-1999'],
}: Partial<TriageRunView> = {}): TriageRunView => ({
  id,
  owner,
  projectId: CHECKOUT.id,
  projectName: CHECKOUT.name,
  trigger,
  status,
  blockedReason: null,
  queuedAt: '2026-10-06T08:00:00.000Z',
  startedAt: '2026-10-06T08:00:05.000Z',
  finishedAt,
  durationMs,
  costUsd,
  bugs,
});

const FOUND = triageRun();
const RUNNING = triageRun({
  id: 'run-now',
  trigger: 'manual',
  status: 'running',
  finishedAt: null,
  durationMs: null,
  costUsd: null,
  bugs: [],
});

const pageOf = <T,>(items: T[]): ApiPage<T> => ({ items, next: null });

const answer = (
  projects: ProjectView[] = [CHECKOUT, PAYMENTS, WORKER, ARCHIVE],
  triages: TriageRunView[] = [RUNNING, FOUND],
) => server.use(get('/projects', projects), get('/triages', pageOf(triages)));

// The page as the router draws it: again for each triage chosen.
const TriageRoute = () => {
  const { id = null } = useParams();
  return <TriagePage key={id} id={id} />;
};

const SCREEN = (
  <>
    <SidebarProvider>
      <TriageList />
    </SidebarProvider>
    <TriageRoute />
    <Toaster />
  </>
);

const openPage = (route: string = TRIAGE_PATH) =>
  renderRoutes(
    [
      { path: TRIAGE_PATH, element: SCREEN },
      { path: TRIAGE_RUN_ROUTE, element: SCREEN },
    ],
    route,
    meView(),
  );

const projectRow = (project: ProjectView) => screen.findByRole('listitem', { name: project.name });

// A row's schedule: its radios, the only ones of the row (the toggle's group is not found by its
// name in jsdom).
const scheduleOf = (project: ProjectView) => projectRow(project);

// The past triages, in the sidebar.
const pastTriages = () => screen.findByRole('navigation', { name: 'Past triages' });

// The detail pane, once its triage is read: a sheet, the window of a test being narrow.
const detail = async () => {
  const pane = await screen.findByRole('dialog', { name: 'Triage' });
  await within(pane).findByRole('heading', { name: /^Triage of / });
  return pane;
};

const patched = (): unknown[] => {
  const sent: unknown[] = [];
  server.use(
    http.patch(apiUrl('/projects/:id'), async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(PAYMENTS);
    }),
  );
  return sent;
};

// Ada asks: the work of the fixtures is hers (D69).
beforeEach(() => {
  server.use(get('/me', meView()));
});

describe('TriagePage, the projects', () => {
  test('Given projects enabled and not, with and without logs, when the page opens, then every enabled one is listed with its Logs connector, the member’s schedule and the triage running now; one without logs says so, its schedule disabled', async () => {
    answer();

    openPage();

    const checkout = await projectRow(CHECKOUT);
    expect(within(checkout).getByText('Logs · Datadog')).toBeTruthy();
    expect(within(checkout).getByRole('radio', { name: '4 h' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(
      within(checkout)
        .getByRole('link', { name: /^Running · started / })
        .getAttribute('href'),
    ).toBe(pageInTenant('/runs/run-now'));
    const payments = await projectRow(PAYMENTS);
    expect(within(payments).getByRole('radio', { name: 'Off' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(within(payments).getByText('Idle')).toBeTruthy();
    const worker = await projectRow(WORKER);
    expect(within(worker).getByText('No Logs connector')).toBeTruthy();
    expect(
      within(worker)
        .getAllByRole('radio')
        .every((radio) => radio.hasAttribute('disabled')),
    ).toBe(true);
    expect(within(worker).queryByRole('button', { name: /^Actions for/ })).toBeNull();
    expect(screen.queryByRole('listitem', { name: ARCHIVE.name })).toBeNull();
    expect(screen.getByRole('link', { name: 'Settings › Projects' }).getAttribute('href')).toBe(
      pageInTenant('/settings/projects'),
    );
  });

  test('Given a project whose schedule is off, when 12 h is chosen, then only its triage is sent, with the window it had, and nothing else is asked', async () => {
    const user = userEvent.setup();
    answer();
    const sent = patched();
    openPage();

    await user.click(within(await scheduleOf(PAYMENTS)).getByRole('radio', { name: '12 h' }));

    await waitFor(() =>
      expect(sent).toEqual([
        { triage: { everyHours: 12, maxWindowHours: 4 } } satisfies UpdateProjectBody,
      ]),
    );
  });

  test('Given a project scheduled every 4 hours, when Off is chosen, then its triage is turned off, its window kept', async () => {
    const user = userEvent.setup();
    answer();
    const sent = patched();
    openPage();

    await user.click(within(await scheduleOf(CHECKOUT)).getByRole('radio', { name: 'Off' }));

    await waitFor(() =>
      expect(sent).toEqual([
        { triage: { everyHours: null, maxWindowHours: 24 } } satisfies UpdateProjectBody,
      ]),
    );
  });

  test('Given a schedule the API refuses, when it is chosen, then the refusal is toasted and the row goes back to what the API holds', async () => {
    const user = userEvent.setup();
    answer();
    server.use(
      http.patch(apiUrl('/projects/:id'), () =>
        refusal(400, { code: 'TRIAGE_NEEDS_LOGS', message: 'A triage needs a Logs connector' }),
      ),
    );
    openPage();

    const schedule = await scheduleOf(PAYMENTS);
    await user.click(within(schedule).getByRole('radio', { name: '24 h' }));

    expect(await screen.findByText('Your schedule of acme-payments was not saved')).toBeTruthy();
    expect(screen.getByText('A triage needs a Logs connector')).toBeTruthy();
    await waitFor(() =>
      expect(
        within(schedule).getByRole('radio', { name: 'Off' }).getAttribute('aria-checked'),
      ).toBe('true'),
    );
  });

  test('Given a schedule set before to every 6 hours, when the page opens, then 6 h is offered beside the others, and chosen', async () => {
    answer([withLogs(PAYMENTS.id, PAYMENTS.name, triageOf({ everyHours: 6 }))], []);

    openPage();

    const schedule = await scheduleOf(PAYMENTS);
    expect(
      within(schedule)
        .getAllByRole('radio')
        .map((radio) => radio.textContent),
    ).toEqual(['Off', '4 h', '6 h', '12 h', '24 h']);
    expect(within(schedule).getByRole('radio', { name: '6 h' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  test('Given a project whose triage is off, when its window is set to 48 hours from its menu, then the API’s windows are offered, seeded with its own, and the window is sent with the triage still off (D60)', async () => {
    const user = userEvent.setup();
    answer();
    const sent = patched();
    openPage();

    await user.click(
      within(await projectRow(PAYMENTS)).getByRole('button', { name: 'Actions for acme-payments' }),
    );
    await user.click(await screen.findByRole('menuitem', { name: 'Reads back at most…' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'How far back acme-payments is read',
    });
    const window = within(dialog).getByRole('combobox', { name: 'Reads back at most' });
    expect(
      within(window)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['1 hour', '4 hours', '12 hours', '24 hours', '48 hours']);
    expect((window as HTMLSelectElement).value).toBe('4');
    await user.selectOptions(window, '48 hours');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('How far back acme-payments is read saved')).toBeTruthy();
    expect(sent).toEqual([
      { triage: { everyHours: null, maxWindowHours: 48 } } satisfies UpdateProjectBody,
    ]);
  });

  test('Given no project enabled and no triage, when the page opens, then the projects and the list each say how to fill them, Settings › Projects a link', async () => {
    answer([ARCHIVE], []);

    openPage();

    expect(await screen.findByText(/^No project is enabled: enable one on/)).toBeTruthy();
    expect(
      screen
        .getAllByRole('link', { name: 'Settings › Projects' })
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      expect.stringMatching(/\/settings\/projects$/),
      expect.stringMatching(/\/settings\/projects$/),
    ]);
    expect(
      await within(await pastTriages()).findByText('No triage yet: start one with New triage.'),
    ).toBeTruthy();
  });

  test('Given the API failing, when the page opens, then the projects and the list say it, and neither says it is empty', async () => {
    server.use(
      http.get(apiUrl('/projects'), () => refusal(500, INTERNAL_ERROR)),
      http.get(apiUrl('/triages'), () => refusal(500, INTERNAL_ERROR)),
    );

    openPage();

    await waitFor(() => expect(screen.getAllByText('Internal error')).toHaveLength(2));
    expect(screen.queryByText('No triage yet: start one with New triage.')).toBeNull();
    expect(screen.queryByText(/^No project is enabled/)).toBeNull();
  });
});

describe('TriagePage, the triages run', () => {
  test('Given past triages, when the page opens, then the sidebar lists them newest first, each its project and how it went, the newest marked', async () => {
    answer();

    openPage();

    const links = await within(await pastTriages()).findAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      pageInTenant(triagePath(RUNNING.id)),
      pageInTenant(triagePath(FOUND.id)),
    ]);
    expect(links[0]?.textContent).toContain('Now · running');
    expect(links[1]?.textContent).toMatch(/ · 2 bugs filed$/);
    expect(links[0]?.getAttribute('data-active')).toBe('true');
    expect(links[1]?.getAttribute('data-active')).toBe('false');
  });

  test('Given a triage chosen, when its page opens, then its detail says when and how it started, the bugs it filed in the tracker, each linked with Start, its facts and its session', async () => {
    answer();

    openPage(triagePath(FOUND.id));

    const pane = await detail();
    expect(within(pane).getByText(/ · on a schedule$/)).toBeTruthy();
    expect(
      within(pane).getByRole('heading', { name: 'Triage of acme-loan-checkout-web' }),
    ).toBeTruthy();
    const bugs = await within(pane).findByRole('region', { name: '2 bugs filed in Jira' });
    const bug = within(bugs).getByRole('listitem', { name: 'PAYX-1999' });
    expect(within(bug).getByRole('link', { name: 'PAYX-1999' }).getAttribute('href')).toBe(
      'https://acme.atlassian.net/browse/PAYX-1999',
    );
    expect(within(bug).getByRole('button', { name: 'Start PAYX-1999' })).toBeTruthy();
    expect(within(pane).getByText('Succeeded')).toBeTruthy();
    expect(within(pane).getByText('$0.41')).toBeTruthy();
    expect(within(pane).queryByText('Owner')).toBeNull();
    expect(within(pane).getByRole('link', { name: 'Open the session' }).getAttribute('href')).toBe(
      pageInTenant('/runs/run-1'),
    );
    // The sheet, modal, hides the sidebar from a screen reader: read it as the eye does.
    const list = await screen.findByRole('navigation', { name: 'Past triages', hidden: true });
    const chosen = within(list).getByRole('link', { name: /2 bugs filed/, hidden: true });
    expect(chosen.getAttribute('data-active')).toBe('true');
  });

  test('Given a triage that ended, when Delete this triage is confirmed, then it is deleted and the page says so', async () => {
    const user = userEvent.setup();
    const deleted: string[] = [];
    answer();
    server.use(
      http.delete(apiUrl('/triages/:id'), ({ params }) => {
        deleted.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage(triagePath(FOUND.id));

    await user.click(within(await detail()).getByRole('button', { name: 'Delete this triage' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete this triage?' });
    expect(within(confirm).getByText(/Its cost stays in the totals/)).toBeTruthy();
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Triage deleted')).toBeTruthy();
    expect(deleted).toEqual([FOUND.id]);
  });

  test('Given a triage still running, when it is chosen, then Delete is disabled and says to stop it on its session first', async () => {
    answer();

    openPage(triagePath(RUNNING.id));

    const pane = await detail();
    expect(
      within(pane).getByRole('button', { name: 'Delete this triage' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(within(pane).getByText('Stop or cancel it on its session to delete it.')).toBeTruthy();
    // Running, it has filed none yet — never "No bug filed", which only an ended one says.
    expect(within(pane).getByText('No bug filed yet')).toBeTruthy();
  });

  test("Given a colleague's triage that ended, when it is chosen, then its owner is named and its session offered, not Delete (D69)", async () => {
    answer([CHECKOUT], [triageRun({ owner: BEA })]);

    openPage(triagePath(FOUND.id));

    const pane = await detail();
    expect(within(pane).getByText('Owner')).toBeTruthy();
    expect(within(pane).getByText(BEA.name)).toBeTruthy();
    expect(within(pane).getByRole('link', { name: 'Open the session' })).toBeTruthy();
    expect(within(pane).queryByRole('button', { name: 'Delete this triage' })).toBeNull();
  });
});

describe('TriagePage, New triage', () => {
  test('Given a project chosen, when New triage runs it, then a triage of that project is queued, the page says so and the dialog closes; only the projects with logs are offered', async () => {
    const user = userEvent.setup();
    const queued: string[] = [];
    answer();
    server.use(
      http.post(apiUrl('/projects/:id/triage'), ({ params }) => {
        queued.push(String(params.id));
        return HttpResponse.json({ id: 'run-9' });
      }),
    );
    openPage();

    await user.click(within(await pastTriages()).getByRole('button', { name: 'New triage' }));
    const dialog = await screen.findByRole('dialog', { name: 'New triage' });
    const project = await within(dialog).findByLabelText('Project');
    expect(
      within(project)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([CHECKOUT.name, PAYMENTS.name]);
    await user.selectOptions(project, PAYMENTS.id);
    await user.click(within(dialog).getByRole('button', { name: 'Run' }));

    expect(await screen.findByText('Triage of acme-payments queued')).toBeTruthy();
    expect(queued).toEqual([PAYMENTS.id]);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New triage' })).toBeNull());
  });

  test('Given a triage already running on the project, when New triage runs it, then the refusal is said in the dialog, which stays open', async () => {
    const user = userEvent.setup();
    answer();
    server.use(
      http.post(apiUrl('/projects/:id/triage'), () =>
        refusal(409, {
          code: 'TRIAGE_ALREADY_ACTIVE',
          message:
            'A triage of acme-loan-checkout-web is already queued or running, started by hand 5 minutes ago',
        }),
      ),
    );
    openPage();

    await user.click(within(await pastTriages()).getByRole('button', { name: 'New triage' }));
    const dialog = await screen.findByRole('dialog', { name: 'New triage' });
    await user.click(await within(dialog).findByRole('button', { name: 'Run' }));

    expect(await within(dialog).findByText(/started by hand 5 minutes ago/)).toBeTruthy();
  });

  test('Given no enabled project with a Logs connector, when New triage opens, then it says so, Settings › Projects its link', async () => {
    const user = userEvent.setup();
    answer([WORKER, ARCHIVE]);
    openPage();

    await user.click(within(await pastTriages()).getByRole('button', { name: 'New triage' }));
    const dialog = await screen.findByRole('dialog', { name: 'New triage' });

    expect(
      await within(dialog).findByText(/^No enabled project has a Logs connector: choose one on/),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole('link', { name: 'Settings › Projects' }).getAttribute('href'),
    ).toMatch(/\/settings\/projects$/);
  });

  test("Given New triage, when a project is chosen, then it says how far back the member's schedule of that project reads: the default with none, theirs otherwise (D60)", async () => {
    const user = userEvent.setup();
    answer();
    openPage();

    await user.click(within(await pastTriages()).getByRole('button', { name: 'New triage' }));
    const dialog = await screen.findByRole('dialog', { name: 'New triage' });
    await within(dialog).findByText('Reads back at most 24 hours, as your schedule of it says.');
    const project = within(dialog).getByRole('combobox', { name: 'Project' });
    await user.selectOptions(project, PAYMENTS.name);

    // The sentence is the select's description, which a screen reader reads with it.
    const description = document.getElementById(project.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toBe(
      'Reads back at most 4 hours, as your schedule of it says.',
    );
  });
});

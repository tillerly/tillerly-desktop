import type {
  CreatePlanBody,
  PlanEpicsView,
  PlanSummaryView,
} from '@tillerly/contracts/plans/plans.types';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { renderPage, pageInTenant } from '@/test/render';
import { ATLASSIAN_DOCS } from '@/mocks/fixtures/workspace';
import { meView } from '@/mocks/fixtures/members';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import {
  CHECKOUT,
  INSTALMENTS,
  planDetail,
  planSummary,
  project,
  PROJECTS,
  SETTINGS,
} from '@/mocks/fixtures/plans';
import { NewPlanPage } from './NewPlanPage';
import type { Page as ApiPage } from '@tillerly/contracts/common/common.types';

// The form of a new plan at /plans/new (D146), rendered as the app renders it, against the API
// faked by MSW: its values empty, Cancel back to the plans and none with no plan; a plan started
// trimmed with its brief, its repositories and no epic, then opened; where it publishes asked only
// for repositories whose Documentation differs; an open epic's key, New epic, and a site whose
// epics cannot be read; Enter in the search starting nothing; a title of spaces sending nothing,
// focused; an unknown repository's refusal said; the repositories in the folder, enabled first.

const REFUNDS = planSummary();

// Start planning while the plan is on its way: its spinner, then its words.
const STARTING = /Starting…$/;

// One page of the plans, the last one.
const pageOf = (items: PlanSummaryView[]): ApiPage<PlanSummaryView> => ({ items, next: null });

const serve = (plans: PlanSummaryView[] = [REFUNDS]) =>
  server.use(get('/plans', pageOf(plans)), get('/workspace', SETTINGS), get('/projects', PROJECTS));

// The form of a new plan (/plans/new, D146), as the app renders it: with its toasts.
const openPage = () =>
  renderPage(
    <>
      <NewPlanPage />
      <Toaster />
    </>,
    { route: '/plans/new', me: meView() },
  );

describe('NewPlanPage (D146)', () => {
  test('Given plans, when the form of a new plan opens, then it is the page, its values empty, and Cancel goes back to the plans', async () => {
    // given
    serve();
    const { router } = openPage();

    // when
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    // then
    expect(screen.getByRole('heading', { level: 1, name: 'New plan' })).toBeTruthy();
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('');
    await vi.waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant('/plans')));
  });

  test('Given no plan, when the form of a new plan opens, then it is the only way on: no Cancel', async () => {
    serve([]);

    openPage();

    expect(await screen.findByLabelText('What do you want to build?')).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull());
  });

  test('Given the form of a new plan, when it is filled and started, then the brief, the repositories and no epic are sent, trimmed, and the new plan opens', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    serve();
    server.use(
      http.post(apiUrl('/plans'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(planDetail({ id: 'plan-new' }));
      }),
    );
    const { router } = openPage();

    // when
    await user.type(screen.getByLabelText('Title'), ' Show the refund status at checkout ');
    await user.click(await screen.findByLabelText('acme-loan-checkout-web'));
    await user.type(
      screen.getByLabelText('What do you want to build?'),
      'The customer cannot see whether a refund was issued.',
    );
    await user.click(screen.getByRole('button', { name: 'Start planning' }));

    // then
    await expect
      .poll(() => sent)
      .toEqual({
        title: 'Show the refund status at checkout',
        projectIds: [CHECKOUT.id],
        epicKey: null,
        createEpic: false,
        documentationProjectId: null,
        brief: 'The customer cannot see whether a refund was issued.',
      } satisfies CreatePlanBody);
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(pageInTenant('/plans/plan-new')),
    );
  });

  test('Given two repositories whose documentation differs, when they are checked, then the plan asks where it publishes its ADRs and terms, and sends the choice', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    const documented = (id: string, name: string, adrLocation: string) =>
      project({
        id,
        name,
        connectors: {
          tickets: null,
          documentation: {
            connectorId: ATLASSIAN_DOCS.connectorId,
            connectorKey: ATLASSIAN_DOCS.connectorKey,
            name: ATLASSIAN_DOCS.name,
            adrLocation,
            domainLocation: ATLASSIAN_DOCS.domainLocation,
          },
          logs: null,
        },
      });
    server.use(
      get('/plans', pageOf([REFUNDS])),
      get('/workspace', SETTINGS),
      get('/projects', [
        documented(CHECKOUT.id, CHECKOUT.name, 'https://acme.atlassian.net/wiki/x/1'),
        documented(INSTALMENTS.id, INSTALMENTS.name, 'https://acme.atlassian.net/wiki/x/2'),
      ]),
      http.post(apiUrl('/plans'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(planDetail({ id: 'plan-new' }));
      }),
    );
    openPage();
    await user.type(screen.getByLabelText('Title'), 'Refund status');
    await user.click(await screen.findByLabelText(CHECKOUT.name));
    expect(screen.queryByLabelText('Publish ADRs and terms in')).toBeNull();

    // when
    await user.click(screen.getByLabelText(INSTALMENTS.name));
    await user.selectOptions(screen.getByLabelText('Publish ADRs and terms in'), INSTALMENTS.id);
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show it.');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));

    // then
    await expect
      .poll(() => sent)
      .toMatchObject({
        projectIds: [CHECKOUT.id, INSTALMENTS.id],
        documentationProjectId: INSTALMENTS.id,
      });
  });

  test('Given an open epic of the repository chosen in the list, when the plan is started, then its key is sent', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    const asked: URLSearchParams[] = [];
    serve();
    server.use(
      http.get(apiUrl('/plans/epics'), ({ request }) => {
        asked.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          epics: [{ key: 'PAYX-1300', summary: 'Instalment fees' }],
          failures: [],
        } satisfies PlanEpicsView);
      }),
      http.post(apiUrl('/plans'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(planDetail({ id: 'plan-new' }));
      }),
    );
    openPage();
    expect(screen.getByRole('combobox', { name: 'Epic' }).textContent).toBe('No epic');
    expect(screen.getByText('The tickets are published without an epic.')).toBeTruthy();
    // Short texts: what is asserted is the epic key and the repositories, not what was typed.
    await user.type(screen.getByLabelText('Title'), 'Fees');
    await user.click(await screen.findByLabelText('acme-instalments-api'));

    await user.click(screen.getByRole('combobox', { name: 'Epic' }));
    await user.click(await screen.findByRole('option', { name: /PAYX-1300/ }));

    expect(screen.getByRole('combobox', { name: 'Epic' }).textContent).toBe(
      'PAYX-1300 · Instalment fees',
    );
    expect(screen.getByText('The tickets are linked to it when you publish.')).toBeTruthy();
    expect(asked[0]?.get('projectIds')).toBe(INSTALMENTS.id);
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show it.');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));

    await expect
      .poll(() => sent)
      .toMatchObject({ epicKey: 'PAYX-1300', createEpic: false, projectIds: [INSTALMENTS.id] });
  });

  test('Given New epic chosen, when the plan is started, then a new epic is asked for', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    serve();
    server.use(
      http.get(apiUrl('/plans/epics'), () =>
        HttpResponse.json({ epics: [], failures: [] } satisfies PlanEpicsView),
      ),
      http.post(apiUrl('/plans'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(planDetail({ id: 'plan-new' }));
      }),
    );
    openPage();
    await user.type(screen.getByLabelText('Title'), 'Fees');
    await user.click(await screen.findByLabelText('acme-instalments-api'));

    await user.click(screen.getByRole('combobox', { name: 'Epic' }));
    await user.click(await screen.findByRole('option', { name: 'New epic' }));
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show it.');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));

    await expect.poll(() => sent).toMatchObject({ epicKey: null, createEpic: true });
  });

  test('Given a site whose epics cannot be read, when the list opens, then it says so and offers none of its epics, only No epic and New epic', async () => {
    const user = userEvent.setup();
    serve();
    server.use(
      http.get(apiUrl('/plans/epics'), () =>
        HttpResponse.json({
          epics: [],
          failures: [
            { tracker: 'jira', siteUrl: 'https://acme.atlassian.net', message: 'Unauthorized' },
          ],
        } satisfies PlanEpicsView),
      ),
    );
    openPage();
    await user.click(await screen.findByLabelText('acme-instalments-api'));

    await user.click(screen.getByRole('combobox', { name: 'Epic' }));

    expect(
      await screen.findByText('The epics on https://acme.atlassian.net could not be read.'),
    ).toBeTruthy();
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'No epic',
      'New epic',
    ]);
  });

  test('Given a new plan ready to start, when Enter is pressed in the repository search, then it is not started until Start planning', async () => {
    // given
    const user = userEvent.setup();
    let calls = 0;
    serve([]);
    server.use(
      http.post(apiUrl('/plans'), () => {
        calls += 1;
        return HttpResponse.json(planDetail({ id: 'plan-new' }));
      }),
    );
    openPage();
    await user.type(await screen.findByLabelText('Title'), 'Show the refund status at checkout');
    await user.click(await screen.findByLabelText('acme-loan-checkout-web'));
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show the refund status.');

    // when
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'billing{Enter}');

    // then
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveProperty('value', 'billing');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));
    await vi.waitFor(() => expect(calls).toBe(1));
  });

  test('Given a title of spaces, when the plan is started, then nothing is sent and the title says what it needs, focused and described by it', async () => {
    const user = userEvent.setup();
    let calls = 0;
    serve([]);
    server.use(
      http.post(apiUrl('/plans'), () => {
        calls += 1;
        return HttpResponse.json(planDetail());
      }),
    );
    openPage();

    const title = await screen.findByLabelText('Title');
    await user.type(title, '   ');
    await user.click(await screen.findByLabelText('acme-loan-checkout-web'));
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show the refund status.');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));

    const sentence = await screen.findByText('Write a title of 3 to 150 characters.');
    expect(title.getAttribute('aria-describedby')).toBe(sentence.id);
    expect(document.activeElement).toBe(title);
    expect(calls).toBe(0);
  });

  test('Given a repository the API does not know, when the plan is started, then its refusal is said in the form until a field is edited', async () => {
    const user = userEvent.setup();
    serve([]);
    server.use(
      http.post(apiUrl('/plans'), () =>
        refusal(400, { code: 'UNKNOWN_REPOSITORY', message: 'Unknown repository' }),
      ),
    );
    openPage();

    await user.type(await screen.findByLabelText('Title'), 'Show the refund status at checkout');
    await user.click(await screen.findByLabelText('acme-loan-checkout-web'));
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show the refund status.');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));

    expect(await screen.findByText('Unknown repository')).toBeTruthy();
    expect(screen.getByLabelText('What do you want to build?')).toBeTruthy();
    await user.type(screen.getByLabelText('Title'), '!');
    expect(screen.queryByText('Unknown repository')).toBeNull();
  });

  test('Given a plan on its way, when a field is edited before the API answers, then Start planning stays busy, and the plan opens once it is made', async () => {
    const user = userEvent.setup();
    serve([]);
    // The API answers once the test lets it: the start is on its way until then.
    let answer: () => void = () => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post(apiUrl('/plans'), async () => {
        await answered;
        return HttpResponse.json(planDetail({ id: 'plan-new' }));
      }),
    );
    const { router } = openPage();
    await user.type(await screen.findByLabelText('Title'), 'Show the refund status at checkout');
    await user.click(await screen.findByLabelText('acme-loan-checkout-web'));
    await user.type(screen.getByLabelText('What do you want to build?'), 'Show the refund status.');
    await user.click(screen.getByRole('button', { name: 'Start planning' }));
    expect(await screen.findByRole('button', { name: STARTING })).toBeTruthy();

    await user.type(screen.getByLabelText('Title'), '!');

    // Still on its way: never detached from the form, nor offered to be sent again.
    expect(screen.getByRole('button', { name: STARTING })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start planning' })).toBeNull();
    answer();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(pageInTenant('/plans/plan-new')),
    );
  });

  test('Given the repositories, when a new plan lists them, then those in the folder come, the enabled first; one not enabled cannot be checked and says where to enable it; a search keeps the checked one, and none matching says so', async () => {
    // given
    const user = userEvent.setup();
    serve([]);
    openPage();
    // The checklist is a group named by its legend.
    const picker = await screen.findByRole('group', { name: 'Repositories involved' });
    await screen.findByLabelText('acme-loan-checkout-web');

    // then
    expect(
      within(picker)
        .getAllByRole('checkbox')
        .map((box) => box.id && document.querySelector(`label[for="${box.id}"]`)?.textContent),
    ).toEqual(['acme-instalments-api', 'acme-loan-checkout-web', 'acme-merchant-portal']);
    expect(within(picker).getByLabelText('acme-merchant-portal')).toHaveProperty('disabled', true);
    expect(within(picker).getByLabelText('acme-instalments-api')).toHaveProperty('disabled', false);
    expect(
      within(picker).getByRole('link', { name: 'Settings › Projects' }).getAttribute('href'),
    ).toBe(pageInTenant(PROJECTS_PATH));
    expect(within(picker).queryByText('acme-legacy-backoffice')).toBeNull();

    // when
    await user.click(within(picker).getByLabelText('acme-instalments-api'));
    expect(screen.getByRole('group', { name: 'Repositories involved (1)' })).toBe(picker);
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'checkout');

    // then
    expect(within(picker).getAllByRole('checkbox')).toHaveLength(2);
    await user.clear(screen.getByRole('textbox', { name: 'Search' }));
    await user.click(within(picker).getByLabelText('acme-instalments-api'));
    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'billing');
    expect(within(picker).getByText('No repository matches.')).toBeTruthy();
  });
});

import type { PublishPlanBody } from '@tillerly/contracts/plans/publishing/publishing.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { afterEach, beforeAll, describe, expect, test, vi, beforeEach } from 'vitest';
import { LIVE_MS } from '@/lib/query/cadences';
import { ADA, BEA, meView } from '@/mocks/fixtures/members';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage, pageInTenant } from '@/test/render';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import {
  CHECKOUT,
  planAdr,
  planDetail,
  planMessage,
  planQuestion,
  planTerm,
  planTicket,
  planAssignees,
  PROJECTS,
  SETTINGS,
} from '@/mocks/fixtures/plans';
import { planKeys } from '@/lib/query/keys/plans';
import { PlanPage } from './PlanPage';
import type { PlanDetailView, PlanRepositoryView } from '@tillerly/contracts/plans/plans.types';

// A plan's page against the API faked by MSW: its header, conversation, tabs and foot; a refusal
// and a failed refresh said; a message sent trimmed, once, the next one typed kept and a refused
// one given back; repositories added and taken out at once; Publish, Implement and Delete; the open
// questions one at a time with their recommendation preselected; a colleague's plan read only; and
// Reassign, its dialog, its refusals and its locks (D59).
//
// It runs in the narrow layout, the detail pane a sheet opened by Details: in jsdom the wide panes
// take every pointer.

const STALE = 'Could not refresh: what is shown may not be current.';
const INTERNAL_ERROR = { code: 'INTERNAL', message: 'Internal error' };
const PLAN_ID = 'plan-refunds';

const serve = (plan: PlanDetailView = planDetail()) =>
  server.use(
    get(`/plans/${PLAN_ID}`, plan),
    get('/workspace', SETTINGS),
    get('/projects', PROJECTS),
  );

const openPage = () =>
  renderPage(<PlanPage id={PLAN_ID} />, { route: `/plans/${PLAN_ID}`, me: meView() });

// The page with the toasts it shows.
const openPageWithToasts = () =>
  renderPage(
    <>
      <PlanPage id={PLAN_ID} />
      <Toaster />
    </>,
    { route: `/plans/${PLAN_ID}`, me: meView() },
  );

// The page's header: the plan's title, its repositories and what the planner cost, and its menu.
const pageHeader = async (): Promise<HTMLElement> => {
  const title = await screen.findByRole('heading', { level: 1 });
  const header = title.closest<HTMLElement>('header');
  if (header === null) {
    throw new Error('No header around the title');
  }
  return header;
};

beforeAll(() => {
  // A toast is swiped from where it is pressed, which jsdom does not capture.
  Element.prototype.setPointerCapture ??= () => {};
});

// The detail pane, a sheet in jsdom's window (under WIDE_PANES): opened from the header.
const openDetails = async (): Promise<HTMLElement> => {
  await userEvent.click(within(await pageHeader()).getByRole('button', { name: 'Details' }));
  return screen.findByRole('dialog', { name: 'Details' });
};

// A tab of the detail pane, by its label: a tab names how many it holds beside it.
const TAB_NAME = { tickets: /^Tickets/, docs: /^Docs/, details: /^Details/ } as const;

const openTab = async (details: HTMLElement, tab: keyof typeof TAB_NAME): Promise<HTMLElement> => {
  await userEvent.click(within(details).getByRole('tab', { name: TAB_NAME[tab] }));
  return within(details).getByRole('tabpanel', { name: TAB_NAME[tab] });
};

// The menu of the header: Reassign, Delete, or the way to the Builder.
const MENU = 'More actions for this plan';

const openMenu = async (): Promise<HTMLElement> => {
  await userEvent.click(within(await pageHeader()).getByRole('button', { name: MENU }));
  return screen.findByRole('menu');
};

afterEach(() => {
  vi.useRealTimers();
});

// Ada asks: the work of the fixtures is hers.
beforeEach(() => {
  server.use(get('/me', meView()));
});

describe('PlanPage', () => {
  test('Given a plan, when its page opens, then its header says its repositories and what the planner cost, the conversation opens on the brief, and the detail holds its ticket drafts and Publish', async () => {
    // given
    serve();

    // when
    openPage();

    // then
    const header = await pageHeader();
    expect(
      within(header).getByRole('heading', { level: 1, name: 'Show the refund status at checkout' }),
    ).toBeTruthy();
    expect(within(header).getByText('planner $1.84')).toBeTruthy();
    // Under the title, the repositories the planner reads.
    expect(
      within(screen.getByRole('list', { name: 'The planner reads' })).getByText(
        'acme-loan-checkout-web',
      ),
    ).toBeTruthy();
    expect(within(header).queryByRole('link', { name: 'All plans' })).toBeNull();
    expect(screen.getByText('You · brief')).toBeTruthy();
    expect(screen.getByText('Show the refund status on the checkout order summary.')).toBeTruthy();
    const details = await openDetails();
    expect(
      within(details).getByRole('tab', { name: TAB_NAME.tickets }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(within(details).getByText(/show the refund status on the order summary/)).toBeTruthy();
    expect(within(details).getByRole('button', { name: 'Publish 1 ticket' })).toBeTruthy();
    expect(
      within(details).getByText('Nothing reaches your tracker or your docs before you publish.'),
    ).toBeTruthy();
  });

  test('Given a plan with ADRs and terms, when the page opens on ?tab=docs, then the Docs tab is open, the ADRs then the domain terms; Details says its turns and what it cost', async () => {
    // given
    serve(
      planDetail({
        adrDrafts: [planAdr()],
        domainTermDrafts: [planTerm()],
        messages: [
          planMessage(),
          planMessage({ id: 'answer-1', role: 'agent', content: 'Drafted T1.', runId: 'run-1' }),
          planMessage({ id: 'answer-2', role: 'agent', content: 'Drafted T2.', runId: 'run-2' }),
        ],
      }),
    );

    // when
    renderPage(<PlanPage id={PLAN_ID} />, { route: `/plans/${PLAN_ID}?tab=docs`, me: meView() });
    const details = await openDetails();

    // then
    const docs = within(details).getByRole('tabpanel', { name: TAB_NAME.docs });
    expect(
      within(docs)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['ADRs', 'Domain terms']);
    expect(within(docs).getByText('Read the refund status from the instalments API')).toBeTruthy();
    expect(within(docs).getByText('Refund status')).toBeTruthy();
    const facts = await openTab(details, 'details');
    expect(within(facts).getByText('Planner turns').nextElementSibling?.textContent).toBe('2');
    expect(within(facts).getByText('Planning').nextElementSibling?.textContent).toBe('$1.84');
    expect(within(facts).getByText('Implementation').nextElementSibling?.textContent).toBe('$0.37');
  });

  test('Given a domain term, when Delete is pressed, then it asks first, and deletes only once confirmed', async () => {
    // given
    const user = userEvent.setup();
    let deleted = 0;
    serve(planDetail({ domainTermDrafts: [planTerm()] }));
    server.use(
      http.delete(apiUrl(`/plans/${PLAN_ID}/domain-terms/term-refund-status`), () => {
        deleted += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();
    const docs = await openTab(await openDetails(), 'docs');

    // when
    await user.click(within(docs).getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Delete the term “Refund status”?',
    });

    // then
    expect(deleted).toBe(0);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await vi.waitFor(() => expect(deleted).toBe(1));
  });

  test('Given a plan whose every draft is published, when the detail opens, then its foot offers Implement instead of Publish', async () => {
    // given
    serve(
      planDetail({
        status: 'published',
        ticketDrafts: [
          planTicket({
            ticketKey: 'PAYX-1301',
            publishedAt: '2026-10-02T09:00:00.000Z',
            implementation: {
              state: 'not_requested',
              waitingFor: [],
              runId: null,
              pullRequestId: null,
              pullRequestUrl: null,
            },
          }),
        ],
      }),
    );

    // when
    openPage();
    const details = await openDetails();

    // then
    expect(within(details).getByRole('button', { name: 'Implement' })).toBeTruthy();
    expect(within(details).queryByRole('button', { name: /^Publish/ })).toBeNull();
  });

  test('Given a published ticket whose Builder ticket was cancelled, when the plan opens, then the ticket reads Cancelled and offers Start again (D80)', async () => {
    // given
    serve(
      planDetail({
        status: 'published',
        ticketDrafts: [
          planTicket({
            ticketKey: 'PAYX-1301',
            implementation: {
              state: 'cancelled',
              waitingFor: [],
              runId: null,
              pullRequestId: null,
              pullRequestUrl: null,
            },
          }),
        ],
      }),
    );

    // when
    openPage();

    // then
    const details = await openDetails();
    expect(await within(details).findByText('Cancelled')).toBeTruthy();
    expect(within(details).getByRole('button', { name: 'Start again' })).toBeTruthy();
  });

  test('Given a plan the API does not know, when its page opens, then the refusal is said and no plan is shown', async () => {
    server.use(
      http.get(apiUrl(`/plans/${PLAN_ID}`), () =>
        refusal(404, { code: 'PLAN_NOT_FOUND', message: `Plan ${PLAN_ID} not found` }),
      ),
    );

    openPage();

    expect(await screen.findByText(`Plan ${PLAN_ID} not found`)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  test('Given a plan on screen, when a refresh fails, then it stays, with one line saying it may not be current', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serve();
    openPage();
    await screen.findByRole('heading', { level: 1, name: 'Show the refund status at checkout' });

    server.use(http.get(apiUrl(`/plans/${PLAN_ID}`), () => refusal(500, INTERNAL_ERROR)));
    await vi.advanceTimersByTimeAsync(LIVE_MS);

    expect(await screen.findByText(STALE)).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Show the refund status at checkout' }),
    ).toBeTruthy();
  });

  test('Given a message typed, when it is sent, then the planner receives it trimmed and the composer empties', async () => {
    // given
    const user = userEvent.setup();
    let sent: unknown;
    serve();
    server.use(
      http.post(apiUrl(`/plans/${PLAN_ID}/messages`), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(planDetail());
      }),
    );
    openPage();
    const composer = await screen.findByPlaceholderText('Answer the planner, or ask for changes');

    // when
    await user.type(composer, '  Split the badge into its own ticket.  ');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    // then
    await vi.waitFor(() =>
      expect(sent).toEqual({ content: 'Split the badge into its own ticket.', answers: [] }),
    );
    await vi.waitFor(() => expect((composer as HTMLTextAreaElement).value).toBe(''));
  });

  test('Given a message typed in a plan and not sent, when another plan already read is opened, then its composer is empty', async () => {
    const OTHER_ID = 'plan-other';
    const user = userEvent.setup();
    serve();
    server.use(get(`/plans/${OTHER_ID}`, planDetail({ id: OTHER_ID, title: 'Another plan' })));
    const Routed = () => <PlanPage id={useParams().id ?? ''} />;
    const { router } = renderPage(<Routed />, {
      route: `/plans/${OTHER_ID}`,
      path: '/plans/:id',
      me: meView(),
    });
    const composer = () =>
      screen.findByPlaceholderText<HTMLTextAreaElement>('Answer the planner, or ask for changes');
    await screen.findByRole('heading', { level: 1, name: 'Another plan' });
    await router.navigate(pageInTenant(`/plans/${PLAN_ID}`));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { level: 1, name: 'Another plan' })).toBeNull(),
    );
    await user.type(await composer(), 'Only for the first plan');

    await router.navigate(pageInTenant(`/plans/${OTHER_ID}`));

    await screen.findByRole('heading', { level: 1, name: 'Another plan' });
    expect((await composer()).value).toBe('');
  });

  test('Given a message on its way, when the shortcut is pressed again, then it is sent once', async () => {
    // given
    const user = userEvent.setup();
    let sends = 0;
    let answer: () => void = () => {};
    serve();
    server.use(
      http.post(apiUrl(`/plans/${PLAN_ID}/messages`), async () => {
        sends += 1;
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json(planDetail());
      }),
    );
    openPage();
    const composer = await screen.findByPlaceholderText('Answer the planner, or ask for changes');
    await user.type(composer, 'Split the badge.');

    // when
    await user.keyboard('{Control>}{Enter}{/Control}');
    await vi.waitFor(() => expect(sends).toBe(1));
    await user.keyboard('{Control>}{Enter}{/Control}');
    answer();

    // then
    await vi.waitFor(() => expect((composer as HTMLTextAreaElement).value).toBe(''));
    expect(sends).toBe(1);
  });

  test('Given a message on its way, when the next one is typed meanwhile, then it is still there once the API took the first', async () => {
    // given
    const user = userEvent.setup();
    let answer: () => void = () => {};
    let sends = 0;
    serve();
    server.use(
      http.post(apiUrl(`/plans/${PLAN_ID}/messages`), async () => {
        sends += 1;
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json(planDetail());
      }),
    );
    openPage();
    const composer = await screen.findByPlaceholderText('Answer the planner, or ask for changes');
    await user.type(composer, 'Split the badge.');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await vi.waitFor(() => expect(sends).toBe(1));

    // when
    await user.type(composer, 'And keep the copy short.');
    answer();

    // then
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', false),
    );
    expect((composer as HTMLTextAreaElement).value).toBe('And keep the copy short.');
  });

  test('Given a message refused, when the API answers, then it is back in the composer, before what was typed meanwhile', async () => {
    // given
    const user = userEvent.setup();
    let answer: () => void = () => {};
    serve();
    server.use(
      http.post(apiUrl(`/plans/${PLAN_ID}/messages`), async () => {
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return refusal(500, INTERNAL_ERROR);
      }),
    );
    openPage();
    const composer = await screen.findByPlaceholderText('Answer the planner, or ask for changes');
    await user.type(composer, 'Split the badge.');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    // when
    await user.type(composer, 'And keep the copy short.');
    answer();

    // then
    expect(await screen.findByText('Internal error')).toBeTruthy();
    expect((composer as HTMLTextAreaElement).value).toBe(
      'Split the badge.\n\nAnd keep the copy short.',
    );
  });

  test('Given a plan with a repository gone from the folder, when its page opens, then its chip says so, and taking it out is sent at once', async () => {
    // given
    const user = userEvent.setup();
    const gone: PlanRepositoryView = {
      id: 'project-backoffice',
      name: 'acme-legacy-backoffice',
      path: CHECKOUT.path,
      codeHostRepo: CHECKOUT.codeHostRepo,
      enabled: true,
      present: false,
    };
    let saved: unknown;
    serve(planDetail({ repositories: [CHECKOUT, gone] }));
    server.use(
      http.patch(apiUrl(`/plans/${PLAN_ID}`), async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json(planDetail());
      }),
    );
    openPageWithToasts();

    // when
    const chips = await screen.findByRole('list', { name: 'The planner reads' });

    // then
    expect(within(chips).getByText('no longer in the folder')).toBeTruthy();
    await user.click(
      within(chips).getByRole('button', { name: 'Take acme-legacy-backoffice out of the plan' }),
    );
    await vi.waitFor(() => expect(saved).toEqual({ removeProjectIds: ['project-backoffice'] }));
    expect(await screen.findByText('Took acme-legacy-backoffice out of the plan')).toBeTruthy();
  });

  test('Given a plan with one repository, when + Add repository opens, then the last cannot be taken out, only the enabled others are offered, and one is added at once, the conversation saying You did', async () => {
    // given
    const user = userEvent.setup();
    let saved: unknown;
    serve();
    server.use(
      http.patch(apiUrl(`/plans/${PLAN_ID}`), async ({ request }) => {
        saved = await request.json();
        const notice = planMessage({
          id: 'message-notice',
          role: 'system',
          content: `${ADA.name} added acme-instalments-api to the plan. The planner reads it from its next turn.`,
          runId: null,
        });
        const changed = planDetail({ messages: [planMessage(), notice] });
        server.use(get(`/plans/${PLAN_ID}`, changed));
        return HttpResponse.json(changed);
      }),
    );
    openPageWithToasts();

    // when
    const chips = await screen.findByRole('list', { name: 'The planner reads' });

    // then
    expect(
      within(chips).queryByRole('button', { name: `Take ${CHECKOUT.name} out of the plan` }),
    ).toBeNull();
    await user.click(screen.getByRole('combobox', { name: 'Add repository' }));
    expect(await screen.findByRole('option', { name: 'acme-instalments-api' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'acme-merchant-portal' })).toBeNull();

    // when
    await user.click(screen.getByRole('option', { name: 'acme-instalments-api' }));

    // then
    await vi.waitFor(() => expect(saved).toEqual({ addProjectIds: ['project-instalments'] }));
    expect(await screen.findByText('Added acme-instalments-api to the plan')).toBeTruthy();
    expect(
      await screen.findByText(
        'You added acme-instalments-api to the plan. The planner reads it from its next turn.',
      ),
    ).toBeTruthy();
  });

  test('Given an edit of the plan not saved yet, when another tab is opened and the Details tab again, then the edit is still there, and the tab open is in the URL', async () => {
    // given
    const user = userEvent.setup();
    serve();
    const { router } = openPage();
    const details = await openDetails();
    const title = within(await openTab(details, 'details')).getByLabelText('Title');
    await user.clear(title);
    await user.type(title, 'Show the refund status everywhere');

    // when
    await openTab(details, 'tickets');
    expect(router.state.location.search).toBe('?tab=tickets');
    const panel = await openTab(details, 'details');

    // then
    expect((within(panel).getByLabelText('Title') as HTMLInputElement).value).toBe(
      'Show the refund status everywhere',
    );
    expect(router.state.location.search).toBe('?tab=details');
  });

  test('Given a draft to publish, when Publish is confirmed, then the publisher is started', async () => {
    // given
    const user = userEvent.setup();
    let published = false;
    serve();
    server.use(
      http.post(apiUrl(`/plans/${PLAN_ID}/publish`), () => {
        published = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    // when
    await user.click(within(await openDetails()).getByRole('button', { name: 'Publish 1 ticket' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Publish 1 draft?' });
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));

    // then
    await vi.waitFor(() => expect(published).toBe(true));
  });

  test('Given an ADR its documentation has no page for, when Publish is confirmed, then the question names it as left out and the publisher starts without it', async () => {
    // given
    const user = userEvent.setup();
    let sent: PublishPlanBody | null = null;
    serve(
      planDetail({
        ticketDrafts: [planTicket()],
        adrDrafts: [planAdr()],
        domainTermDrafts: [],
        documentationLeftOut: { adrs: 1, domainTerms: 0 },
      }),
    );
    server.use(
      http.post<never, PublishPlanBody>(
        apiUrl(`/plans/${PLAN_ID}/publish`),
        async ({ request }) => {
          sent = await request.json();
          return new HttpResponse(null, { status: 204 });
        },
      ),
    );
    openPage();

    // when
    await user.click(within(await openDetails()).getByRole('button', { name: 'Publish 1 ticket' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Publish 1 draft?' });
    expect(within(dialog).getByText(/1 ADR or domain term will not be published/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Publish without them' }));

    // then
    await vi.waitFor(() => expect(sent).toEqual({ withoutDocumentation: true }));
  });

  test('Given the API refuses to publish, when Publish is confirmed, then its reason is said under the button', async () => {
    const user = userEvent.setup();
    serve();
    server.use(
      http.post(apiUrl(`/plans/${PLAN_ID}/publish`), () =>
        refusal(400, {
          code: 'PLAN_ALREADY_PUBLISHING',
          message: 'The plan is already being published',
        }),
      ),
    );
    openPage();

    const details = await openDetails();
    await user.click(within(details).getByRole('button', { name: 'Publish 1 ticket' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Publish' }),
    );

    expect(await within(details).findByText('The plan is already being published')).toBeTruthy();
  });

  test('Given a plan, when Delete is chosen in its menu, then it asks first, deletes only once confirmed, says so and leaves for the plans', async () => {
    // given
    const user = userEvent.setup();
    let deleted = 0;
    serve();
    server.use(
      http.delete(apiUrl(`/plans/${PLAN_ID}`), () => {
        deleted += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderPage(
      <>
        <PlanPage id={PLAN_ID} />
        <Toaster />
      </>,
      { route: `/plans/${PLAN_ID}`, me: meView() },
    );

    // when
    await user.click(within(await openMenu()).getByRole('menuitem', { name: 'Delete…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete this plan?' });

    // then
    expect(
      within(dialog).getByText('Nothing is deleted on the ticket tracker or in the documentation.'),
    ).toBeTruthy();
    expect(deleted).toBe(0);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await vi.waitFor(() => expect(deleted).toBe(1));
    expect(await screen.findByText('Deleted “Show the refund status at checkout”')).toBeTruthy();
    await vi.waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant('/plans')));
  });

  test('Given the plan of a Builder ticket, when its page opens, then it offers no Delete, but the way to cancel its ticket in the Builder', async () => {
    // given
    serve(
      planDetail({
        builderTicket: { id: 'bt-1501', key: 'PAYX-1501', startedWithoutPlan: false },
        ticketDrafts: [planTicket({ origin: 'imported', ticketKey: 'PAYX-1501' })],
      }),
    );

    // when
    openPage();

    // then
    const menu = await openMenu();
    expect(within(menu).queryByRole('menuitem', { name: 'Delete…' })).toBeNull();
    expect(
      within(menu)
        .getByRole('menuitem', { name: 'Cancel PAYX-1501 in the Builder' })
        .getAttribute('href'),
    ).toBe(pageInTenant('/builder/bt-1501'));
  });

  test('Given the plan of a ticket started without a plan, when its page opens, then it says there is no planner to write to, in place of the composer, and its foot offers nothing (D228)', async () => {
    // given
    serve(
      planDetail({
        status: 'published',
        implementationRequestedAt: '2026-10-02T09:00:00.000Z',
        messages: [],
        builderTicket: { id: 'bt-1601', key: 'PAYX-1601', startedWithoutPlan: true },
        ticketDrafts: [
          planTicket({
            origin: 'imported',
            ticketKey: 'PAYX-1601',
            publishedAt: '2026-10-02T09:00:00.000Z',
          }),
        ],
      }),
    );

    // when
    openPage();

    // then
    expect(
      await screen.findByText(
        'This plan only holds a ticket started without a plan: there is no planner to write to.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Your message to the planner' })).toBeNull();
    // Its header names its repository, offers none to add, and no planner's cost.
    expect(screen.getByText('Its repository')).toBeTruthy();
    expect(screen.queryByText('The planner reads')).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Add repository' })).toBeNull();
    expect(screen.queryByText(/^planner \$/)).toBeNull();
    const details = await openDetails();
    expect(within(details).queryByRole('button', { name: 'Start ready tickets' })).toBeNull();
    expect(within(details).queryByRole('button', { name: /^Publish/ })).toBeNull();
  });

  test('Given a plan deleted, when the delete succeeds, then its page does not read it again, so no refusal flashes on the way out', async () => {
    // given
    const user = userEvent.setup();
    let reads = 0;
    let deleted = false;
    serve();
    server.use(
      http.get(apiUrl(`/plans/${PLAN_ID}`), () => {
        reads += 1;
        return deleted
          ? refusal(404, { code: 'PLAN_NOT_FOUND', message: `Plan ${PLAN_ID} not found` })
          : HttpResponse.json(planDetail());
      }),
      http.delete(apiUrl(`/plans/${PLAN_ID}`), () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { client } = openPage();
    await user.click(within(await openMenu()).getByRole('menuitem', { name: 'Delete…' }));
    const readsBefore = reads;

    // when
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );
    await vi.waitFor(() => expect(deleted).toBe(true));
    await vi.waitFor(() => expect(client.isMutating()).toBe(0));

    // then
    expect(reads).toBe(readsBefore);
    expect(screen.queryByText(STALE)).toBeNull();
  });

  describe("the planner's open questions", () => {
    const COPY = planQuestion({
      id: 'question-copy',
      question: 'Does the badge say "declined" or "refused"?',
      recommendation: 'Declined',
      why: 'Jira says declined.',
      options: [],
    });
    const PLANNER_TURN = {
      id: 'run-turn-2',
      actorType: 'planner' as const,
      status: 'running' as const,
      blockedReason: null,
      startedAt: '2026-10-01T08:20:00.000Z',
    };

    const captureMessage = () => {
      const captured: { body?: unknown } = {};
      server.use(
        http.post(apiUrl(`/plans/${PLAN_ID}/messages`), async ({ request }) => {
          captured.body = await request.json();
          return HttpResponse.json(planDetail());
        }),
      );
      return captured;
    };

    test('Given two open questions, when the recommendation of one and an own answer of the other are sent with a comment, then one message carries both answers and the comment', async () => {
      // given
      const user = userEvent.setup();
      serve(planDetail({ questions: [planQuestion(), COPY] }));
      const captured = captureMessage();
      openPage();
      const questions = await screen.findByRole('region', { name: 'Open questions (2)' });

      // when — the first keeps its recommendation, preselected; the second is one step on.
      // Its name is its number, then the question.
      await user.click(within(questions).getByRole('button', { name: 'Next question' }));
      const copy = within(questions).getByRole('radiogroup', { name: `02${COPY.question}` });
      await user.click(within(copy).getByRole('radio', { name: 'Another answer' }));
      await user.type(within(questions).getByRole('textbox', { name: 'Your answer' }), ' Refused ');
      await user.type(
        screen.getByRole('textbox', { name: 'Your message to the planner' }),
        'Keep it short.',
      );
      await user.click(screen.getByRole('button', { name: 'Send 2 answers' }));

      // then
      await vi.waitFor(() =>
        expect(captured.body).toEqual({
          content: 'Keep it short.',
          answers: [
            { questionId: 'question-badge', answer: 'Grey, as a closed refund' },
            { questionId: 'question-copy', answer: 'Refused' },
          ],
        }),
      );
    });

    test('Given open questions, when the page opens, then they are shown one at a time, each numbered on its recommendation, Send sends them at once, and Publish waits for them (D146)', async () => {
      // given
      const user = userEvent.setup();
      serve(planDetail({ questions: [planQuestion(), COPY] }));
      const captured = captureMessage();
      openPage();

      // when
      const questions = await screen.findByRole('region', { name: 'Open questions (2)' });

      // then — the first, then the second, each on its recommendation.
      const checkedOf = () =>
        within(questions)
          .getAllByRole('radio', { checked: true })
          .map((radio) => radio.getAttribute('value'));
      expect(within(questions).getByText('Question 1 of 2')).toBeTruthy();
      expect(within(questions).getByText('01')).toBeTruthy();
      expect(checkedOf()).toEqual(['recommended']);
      expect(
        within(questions)
          .getByRole('button', { name: 'Previous question' })
          .hasAttribute('disabled'),
      ).toBe(true);
      await user.click(within(questions).getByRole('button', { name: 'Next question' }));
      expect(within(questions).getByText('Question 2 of 2')).toBeTruthy();
      expect(within(questions).getByText('02')).toBeTruthy();
      expect(checkedOf()).toEqual(['recommended']);
      expect(
        within(questions).getByRole('button', { name: 'Next question' }).hasAttribute('disabled'),
      ).toBe(true);
      expect(screen.getByText('Recommended answers are preselected.')).toBeTruthy();
      await user.click(screen.getByRole('button', { name: 'Send 2 answers' }));
      await vi.waitFor(() =>
        expect(captured.body).toEqual({
          answers: [
            { questionId: 'question-badge', answer: 'Grey, as a closed refund' },
            { questionId: 'question-copy', answer: 'Declined' },
          ],
        }),
      );
      const details = await openDetails();
      expect(
        within(details).getByRole('button', { name: 'Publish 1 ticket' }).hasAttribute('disabled'),
      ).toBe(true);
      expect(within(details).getByText('Answer the planner’s questions to publish.')).toBeTruthy();
    });

    test('Given an open question, when only its other answer is picked, then Send sends that answer with no text', async () => {
      // given
      const user = userEvent.setup();
      serve(planDetail({ questions: [planQuestion()] }));
      const captured = captureMessage();
      openPage();
      const questions = await screen.findByRole('region', { name: 'Open questions (1)' });

      // when
      await user.click(within(questions).getByRole('radio', { name: 'Red, as an error' }));
      await user.click(screen.getByRole('button', { name: 'Send 1 answer' }));

      // then
      await vi.waitFor(() =>
        expect(captured.body).toEqual({
          answers: [{ questionId: 'question-badge', answer: 'Red, as an error' }],
        }),
      );
    });

    test('Given a planner turn running, when the questions are shown, then they can be read and not answered', async () => {
      serve(planDetail({ questions: [planQuestion()], activeRun: PLANNER_TURN }));

      openPage();

      const questions = await screen.findByRole('region', { name: 'Open questions (1)' });
      expect(
        within(questions).getByText('The planner is answering: these questions may change.'),
      ).toBeTruthy();
      expect(
        within(questions)
          .getAllByRole('radio')
          .every((radio) => radio.hasAttribute('disabled')),
      ).toBe(true);
    });

    test('Given questions the planner withdrew meanwhile, when the answers are sent, then the refusal is said under the composer', async () => {
      // given
      const user = userEvent.setup();
      const refused = 'The planner has asked new questions since: answer those';
      serve(planDetail({ questions: [planQuestion()] }));
      server.use(
        http.post(apiUrl(`/plans/${PLAN_ID}/messages`), () =>
          refusal(409, { code: 'QUESTION_NOT_OPEN', message: refused }),
        ),
      );
      openPage();
      const questions = await screen.findByRole('region', { name: 'Open questions (1)' });

      // when
      expect(within(questions).getByRole('radio', { name: /^Grey/ })).toBeTruthy();
      await user.click(screen.getByRole('button', { name: 'Send 1 answer' }));

      // then
      expect(await screen.findByText(refused)).toBeTruthy();
    });

    test('Given no open question, when a refresh brings two, then they are announced once; those there when the page opened are not', async () => {
      // given
      vi.useFakeTimers({ shouldAdvanceTime: true });
      serve(planDetail({ questions: [] }));
      openPage();
      await screen.findByRole('heading', { level: 1, name: 'Show the refund status at checkout' });
      expect(screen.queryByText(/The planner asked/)).toBeNull();

      // when
      server.use(get(`/plans/${PLAN_ID}`, planDetail({ questions: [planQuestion(), COPY] })));
      await vi.advanceTimersByTimeAsync(LIVE_MS);

      // then
      const announced = await screen.findByText('The planner asked 2 questions.');
      expect(announced.getAttribute('role')).toBe('status');
    });
  });
});

describe("PlanPage, a colleague's plan", () => {
  test("Given a colleague's plan, when its page opens, then it says whose it is, its conversation and drafts are read only, nothing is picked for its questions, and its menu offers only Reassign", async () => {
    serve(
      planDetail({
        owner: BEA,
        summary: 'Read the status from the instalments API.',
        ticketDrafts: [
          planTicket({
            ticketKey: 'PAYX-1301',
            implementation: {
              state: 'ready',
              waitingFor: [],
              runId: null,
              pullRequestId: null,
              pullRequestUrl: null,
            },
          }),
          planTicket({ id: 'ticket-draft', position: 2, title: 'add the refund badge' }),
        ],
        adrDrafts: [planAdr()],
        domainTermDrafts: [planTerm()],
        questions: [planQuestion()],
      }),
    );

    openPage();

    expect(await screen.findByText("Bea's plan")).toBeTruthy();
    expect(screen.getByText(/^Bea · /)).toBeTruthy();
    expect(screen.queryByText(/^You · /)).toBeNull();
    expect(
      screen.getByText('You can read it and its conversation; only they change it.'),
    ).toBeTruthy();
    // The conversation: the planner's open question is read, never answered, nothing picked.
    expect(screen.getByText('Which colour does a declined refund take?')).toBeTruthy();
    for (const choice of screen.getAllByRole('radio')) {
      expect(choice.matches(':disabled')).toBe(true);
      expect(choice.getAttribute('aria-checked')).toBe('false');
    }
    expect(screen.queryByRole('button', { name: /^Send/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Your message to the planner' })).toBeNull();
    // The menu: Reassign, as Ada may; nothing that changes the plan.
    const menu = await openMenu();
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Reassign']);
    await userEvent.keyboard('{Escape}');
    // The drafts: no add, edit, delete or start, of a ticket, an ADR or a term; no Publish.
    const details = await openDetails();
    for (const name of ['Add a ticket', 'Add an ADR', 'Add term', 'Start now']) {
      expect(within(details).queryByRole('button', { name })).toBeNull();
    }
    expect(within(details).queryAllByRole('button', { name: /^(Edit|Delete|Publish)/ })).toEqual(
      [],
    );
    // The Details tab: what the plan says, read from it, and no form.
    const panel = await openTab(details, 'details');
    expect(within(panel).queryByLabelText('Title')).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Save' })).toBeNull();
    expect(within(panel).getByText('Read the status from the instalments API.')).toBeTruthy();
    expect(within(panel).getByText('None of its repositories has a Documentation')).toBeTruthy();
  });
});

describe('PlanPage, Reassign (D59)', () => {
  beforeAll(() => {
    // cmdk scrolls the item it selects into view, which jsdom does not do.
    Element.prototype.scrollIntoView ??= () => {};
  });

  const openDialog = async () => {
    await userEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Reassign' }));
    return screen.findByRole('dialog', { name: 'Reassign the plan' });
  };

  test("Given Ada's plan, when she reassigns it to Lucia, then the dialog says what moves and who can take it, Paolo who lacks a repository cannot be chosen, and the request names Lucia", async () => {
    // given
    let sent: unknown = null;
    serve();
    server.use(
      get(`/plans/${PLAN_ID}/assignees`, planAssignees()),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    // when
    const dialog = await openDialog();
    await within(dialog).findByText("1 Builder ticket, 1 resolvers' ticket and 2 queued sessions");
    const paolo = within(dialog).getByRole('option', { name: /Paolo Verdi/ });
    await userEvent.click(within(dialog).getByRole('option', { name: /Lucia Bianchi/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' }),
    );

    // then
    expect(paolo.getAttribute('aria-disabled')).toBe('true');
    expect(within(paolo).getByText('Payments · No project of acme/payments')).toBeTruthy();
    expect(
      within(within(dialog).getByRole('option', { name: /Sara Neri/ })).getByText(
        'Payments and Checkout · Machine offline',
      ),
    ).toBeTruthy();
    expect(
      within(dialog).getByText("Changes not pushed from Ada's machine stay there."),
    ).toBeTruthy();
    await vi.waitFor(() => expect(sent).toEqual({ memberId: 'member-lucia' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('Given a session of the plan running, when the dialog opens, then it says to wait for it, lists nobody and cannot confirm', async () => {
    // given
    serve();
    server.use(get(`/plans/${PLAN_ID}/assignees`, planAssignees({ running: true })));
    openPage();

    // when
    const dialog = await openDialog();

    // then
    expect(
      await within(dialog).findByText(
        'A session of this plan is running: wait for it to end, or stop it, then reassign it.',
      ),
    ).toBeTruthy();
    expect(within(dialog).queryByRole('option')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Reassign' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  test('Given a refusal of the API, when Ada confirms, then the dialog says it in its words and stays open, until she chooses another member', async () => {
    // given
    serve();
    server.use(
      get(`/plans/${PLAN_ID}/assignees`, planAssignees()),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), () =>
        refusal(409, {
          code: 'REASSIGN_WHILE_RUNNING',
          message:
            'A session of "Show the refund status at checkout" is running: wait for it to end, or stop it, then reassign it',
        }),
      ),
    );
    openPage();

    // when
    const dialog = await openDialog();
    await userEvent.click(await within(dialog).findByRole('option', { name: /Lucia Bianchi/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' }),
    );

    // then
    expect(
      await within(dialog).findByText(
        'A session of "Show the refund status at checkout" is running: wait for it to end, or stop it, then reassign it',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Reassign the plan' })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('option', { name: /Sara Neri/ }));
    expect(within(dialog).queryByText(/is running: wait for it to end/)).toBeNull();
  });

  test("Given Ada's plan, when she reassigns it and it is no longer hers to reassign once moved, then the dialog cannot be closed while it is sent, the page says it was reassigned, and who can take it is not read again", async () => {
    // given
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let assigneeReads = 0;
    serve();
    server.use(
      http.get(apiUrl(`/plans/${PLAN_ID}/assignees`), () => {
        assigneeReads += 1;
        return HttpResponse.json(planAssignees());
      }),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), async () => {
        await answered;
        // Lucia's now, and as the API reads it, no longer Ada's to reassign.
        server.use(get(`/plans/${PLAN_ID}`, planDetail({ reassignable: false })));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage(
      <>
        <PlanPage id={PLAN_ID} />
        <Toaster />
      </>,
      { route: `/plans/${PLAN_ID}`, me: meView() },
    );

    // when
    const dialog = await openDialog();
    await userEvent.click(await within(dialog).findByRole('option', { name: /Lucia Bianchi/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' }),
    );
    await userEvent.keyboard('{Escape}');

    // then
    expect(screen.getByRole('dialog', { name: 'Reassign the plan' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(
      true,
    );
    answer();
    expect(await screen.findByText('Reassigned to Lucia Bianchi')).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await vi.waitFor(async () =>
      expect(within(await openMenu()).queryByRole('menuitem', { name: 'Reassign' })).toBeNull(),
    );
    expect(assigneeReads).toBe(1);
  });

  test('Given a Reassign being sent, when Ada clicks another member, then nobody else is chosen, the dialog stays locked, and the refusal of the one sent is said', async () => {
    // given
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    serve();
    server.use(
      get(`/plans/${PLAN_ID}/assignees`, planAssignees()),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), async () => {
        await answered;
        return refusal(409, {
          code: 'PLAN_REASSIGNED_MEANWHILE',
          message: '"Show the refund status at checkout" was reassigned meanwhile: read it again',
        });
      }),
    );
    openPage();
    const dialog = await openDialog();
    await userEvent.click(await within(dialog).findByRole('option', { name: /Lucia Bianchi/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' }),
    );

    // when
    await userEvent.click(within(dialog).getByRole('option', { name: /Sara Neri/ }));
    await userEvent.keyboard('{Escape}');

    // then
    expect(
      within(dialog)
        .getByRole('option', { name: /Sara Neri/ })
        .getAttribute('aria-disabled'),
    ).toBe('true');
    expect(within(dialog).getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(within(dialog).queryByRole('button', { name: 'Close' })).toBeNull();
    answer();
    expect(
      await within(dialog).findByText(
        '"Show the refund status at checkout" was reassigned meanwhile: read it again',
      ),
    ).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' })).toBeTruthy();
  });

  test('Given a refusal, when Ada cancels and opens the dialog again, then the refusal is not said again and nobody is chosen', async () => {
    // given
    serve();
    server.use(
      get(`/plans/${PLAN_ID}/assignees`, planAssignees()),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), () =>
        refusal(409, {
          code: 'REASSIGN_REPOSITORIES_MISSING',
          message: 'Lucia Bianchi has no project of acme/payments: they cannot take it',
        }),
      ),
    );
    openPage();
    let dialog = await openDialog();
    await userEvent.click(await within(dialog).findByRole('option', { name: /Lucia Bianchi/ }));
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' }),
    );
    await within(dialog).findByText(
      'Lucia Bianchi has no project of acme/payments: they cannot take it',
    );

    // when
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    dialog = await openDialog();

    // then
    await within(dialog).findByRole('option', { name: /Lucia Bianchi/ });
    expect(within(dialog).queryByText(/they cannot take it/)).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Reassign' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  test('Given a refusal because a session started meanwhile, when it is said, then who can take it is read again, and the dialog says to wait under it', async () => {
    // given
    let assigneeReads = 0;
    serve();
    server.use(
      http.get(apiUrl(`/plans/${PLAN_ID}/assignees`), () => {
        assigneeReads += 1;
        return HttpResponse.json(planAssignees({ running: assigneeReads > 1 }));
      }),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), () =>
        refusal(409, {
          code: 'REASSIGN_WHILE_RUNNING',
          message:
            'A session of "Show the refund status at checkout" is running: wait for it to end, or stop it, then reassign it',
        }),
      ),
    );
    openPage();
    const dialog = await openDialog();
    await userEvent.click(await within(dialog).findByRole('option', { name: /Lucia Bianchi/ }));

    // when
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Reassign to Lucia Bianchi' }),
    );

    // then
    expect(
      await within(dialog).findByText(
        'A session of this plan is running: wait for it to end, or stop it, then reassign it.',
      ),
    ).toBeTruthy();
    expect(assigneeReads).toBe(2);
    expect(within(dialog).queryByRole('option')).toBeNull();
  });

  test('Given the list of members, when Ada chooses one, then the list is named and says which one is chosen, not only by its check mark', async () => {
    // given
    serve();
    server.use(get(`/plans/${PLAN_ID}/assignees`, planAssignees()));
    openPage();
    const dialog = await openDialog();

    // when
    await userEvent.click(await within(dialog).findByRole('option', { name: /Lucia Bianchi/ }));

    // then
    expect(within(dialog).getByRole('listbox', { name: 'Members to reassign it to' })).toBeTruthy();
    expect(within(dialog).getByRole('option', { name: /Lucia Bianchi.*chosen/ })).toBeTruthy();
    expect(within(dialog).queryByRole('option', { name: /Sara Neri.*chosen/ })).toBeNull();
  });

  test("Given a Reassign of Bea's plan being sent, when what opened its dialog goes meanwhile — a refresh says the plan is no longer Ada's to reassign, so its menu goes — then the page still says it was reassigned once the API took it", async () => {
    // given
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    serve(planDetail({ owner: BEA, reassignable: true }));
    server.use(
      get(`/plans/${PLAN_ID}/assignees`, planAssignees()),
      http.post(apiUrl(`/plans/${PLAN_ID}/reassign`), async () => {
        await answered;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { client } = renderPage(
      <>
        <PlanPage id={PLAN_ID} />
        <Toaster />
      </>,
      { route: `/plans/${PLAN_ID}`, me: meView() },
    );
    const dialog = await openDialog();
    await userEvent.click(await within(dialog).findByRole('option', { name: /Sara Neri/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reassign to Sara Neri' }));

    // when — the toasts of the tests before stay a while: Sara's is this one's.
    server.use(get(`/plans/${PLAN_ID}`, planDetail({ owner: BEA, reassignable: false })));
    await client.invalidateQueries({ queryKey: planKeys.detail(PLAN_ID) });
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    answer();

    // then
    expect(await screen.findByText('Reassigned to Sara Neri')).toBeTruthy();
  });

  test("Given no member who can take it, when the dialog opens, then it says why by who asks: Ada of her own plan, of a colleague's as an organization admin, and as a member", async () => {
    const emptyOf = async (plan: PlanDetailView, role: 'admin' | 'member') => {
      serve(plan);
      server.use(get(`/plans/${PLAN_ID}/assignees`, planAssignees({ assignees: [] })));
      const page = renderPage(<PlanPage id={PLAN_ID} />, {
        route: `/plans/${PLAN_ID}`,
        me: meView({ role }),
      });
      const text = (await within(await openDialog()).findByText(/^No one can take it/)).textContent;
      page.unmount();
      return text;
    };

    expect(await emptyOf(planDetail(), 'admin')).toBe(
      'No one can take it: a member must share a team with you. Add them on Settings › Teams.',
    );
    expect(await emptyOf(planDetail({ owner: BEA, reassignable: true }), 'admin')).toBe(
      `No one can take it: a member must be in a team of ${BEA.name}'s. Add them on Settings › Teams.`,
    );
    expect(await emptyOf(planDetail({ owner: BEA, reassignable: true }), 'member')).toBe(
      `No one can take it: a member must share a team with ${BEA.name} and you. Add them on Settings › Teams.`,
    );
  });

  test("Given Bea's plan, when Ada may reassign it, then its menu offers Reassign and nothing that changes it; when she may not, there is no menu", async () => {
    // given
    serve(planDetail({ owner: BEA, reassignable: true }));
    const { unmount } = openPage();

    // then
    const menu = await openMenu();
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Reassign']);
    unmount();

    serve(planDetail({ owner: BEA, reassignable: false }));
    openPage();
    expect(within(await pageHeader()).queryByRole('button', { name: MENU })).toBeNull();
  });
});

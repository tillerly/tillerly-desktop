import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { beforeEach, describe, expect, test } from 'vitest';
import { myRunnerView, runnerView, worktreesView, worktreeView } from '@/mocks/fixtures/runner';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { pageInTenant, renderRoutes } from '@/test/render';
import { WORKTREE_ROUTE, WORKTREES_PATH } from '@/lib/pages/paths/worktrees';
import { WorktreesPage } from './WorktreesPage';
import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

// Settings › Worktrees as the app routes it, over a mocked API: each worktree's row, one chosen in the URL
// — its facts, what Delete loses and Open the ticket; one of no Builder ticket, old layout and no
// project; one a session keeps; a refused deletion; one awaited and another failed; one no longer listed
// back to none chosen —, Refresh, the machine offline, and not listed yet.

type User = ReturnType<typeof userEvent.setup>;

// GET /runners/mine answering what the test says now: a pairing changes it while the page is open.
const mineAnswers = (first: MyRunnerView) => {
  let current = first;
  server.use(http.get(apiUrl('/runners/mine'), () => HttpResponse.json(current)));
  return (next: MyRunnerView) => {
    current = next;
  };
};

// The worktree of the URL, if any, as the router gives it to the page: one component for both routes, so
// that choosing a worktree keeps the page mounted.
const WorktreesRoute = () => {
  const { id = null } = useParams();
  return <WorktreesPage worktreeId={id} />;
};

const openPage = (route: string = WORKTREES_PATH) =>
  renderRoutes(
    [
      { path: WORKTREES_PATH, element: <WorktreesRoute /> },
      { path: WORKTREE_ROUTE, element: <WorktreesRoute /> },
      { path: '/builder/:id', element: <p>The Builder ticket</p> },
    ],
    route,
  );

beforeEach(() => {
  server.use(http.get(apiUrl('/worktrees'), () => HttpResponse.json(worktreesView([]))));
});

// The detail pane: on jsdom's narrow window, the sheet Details opens.
const DETAILS = { name: 'Details' };

const openDetails = async (user: User): Promise<HTMLElement> => {
  await user.click(await screen.findByRole('button', DETAILS));
  return screen.findByRole('dialog', DETAILS);
};

// A worktree's row, its link by where it is; hidden behind the sheet once it is open.
const rowOf = (ticket: string): Promise<HTMLElement> =>
  screen.findByRole('link', { name: new RegExp(`/${ticket}`), hidden: true });

// A worktree chosen: its row, which opens the sheet of a narrow window.
const detailOf = async (user: User, ticket: string): Promise<HTMLElement> => {
  await user.click(await rowOf(ticket));
  const sheet = await screen.findByRole('dialog', DETAILS);
  await within(sheet).findByText(`Worktree · ${ticket}`);
  return sheet;
};

// The sheet closed by its button — Escape would close the tooltip of the copy button, which has the
// focus —, before the page behind it is used again.
const closeDetails = async (user: User) => {
  await user.click(
    within(screen.getByRole('dialog', DETAILS)).getByRole('button', { name: 'Close' }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog', DETAILS)).toBeNull());
};

describe("Settings › Worktrees, the worktrees of the member's machine (D84, D206)", () => {
  const listed = worktreesView([
    worktreeView({ uncommitted: true, notPushed: 2 }),
    worktreeView({
      id: 'fedcba9876543210',
      ticket: 'PAY-77',
      branch: 'fix/PAY-77',
      path: '/Users/you/projects/checkout.tickets/slot-2/PAY-77',
      inUse: true,
    }),
    worktreeView({
      id: 'aaaaaaaaaaaaaaaa',
      ticket: 'OPS-9',
      builderTicketId: null,
      branch: 'fix/OPS-9',
      repository: 'ops',
      path: '/Users/you/projects/ops.auto-resolver/OPS-9',
      project: null,
      oldLayout: true,
    }),
  ]);

  beforeEach(() => {
    mineAnswers(myRunnerView(runnerView()));
  });

  test('Given the worktrees its Runner listed, when the page opens, then each is a row saying where it is, its branch and its state in a word, and none is chosen', async () => {
    server.use(get<WorktreesView>('/worktrees', listed));
    const user = userEvent.setup();

    openPage();

    expect((await rowOf('PAY-123')).textContent).toBe(
      'checkout.tickets/slot-1/PAY-123fix/PAY-123Changed',
    );
    expect((await rowOf('PAY-77')).textContent).toContain('In use');
    expect((await rowOf('OPS-9')).textContent).toBe('ops.auto-resolver/OPS-9fix/OPS-9Clean');
    expect(screen.getByText(/· 3 worktrees$/)).toBeTruthy();
    const details = await openDetails(user);
    expect(within(details).getByText('Choose a worktree to see its state.')).toBeTruthy();
  });

  test('Given a worktree with work not on the code host, when the member chooses it, then the detail says its facts, what Delete loses and opens its ticket; Delete asks first, and only then is the Runner asked', async () => {
    server.use(get<WorktreesView>('/worktrees', listed));
    const deleted: string[] = [];
    server.use(
      http.delete(apiUrl('/worktrees/:id'), ({ params }) => {
        deleted.push(String(params.id));
        return new HttpResponse(null, { status: 202 });
      }),
    );
    const user = userEvent.setup();
    const { router } = openPage();

    const detail = await detailOf(user, 'PAY-123');

    expect(router.state.location.pathname).toBe(
      pageInTenant('/settings/worktrees/0123456789abcdef'),
    );
    expect(
      within(detail).getByText('/Users/you/projects/checkout.tickets/slot-1/PAY-123'),
    ).toBeTruthy();
    expect(within(detail).getByText('Git state').nextElementSibling?.textContent).toBe(
      'Changes not committed · 2 commits not pushed',
    );
    expect(
      within(detail).getByText('Its changes not committed and its 2 commits not pushed are lost.'),
    ).toBeTruthy();
    expect(within(detail).getByRole('link', { name: 'Open the ticket' }).getAttribute('href')).toBe(
      pageInTenant('/builder/builder-ticket-pay-123'),
    );
    await user.click(within(detail).getByRole('button', { name: 'Delete the worktree' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Delete the worktree of PAY-123?')).toBeTruthy();
    expect(deleted).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(deleted).toEqual(['0123456789abcdef']));
  });

  test('Given a worktree of no Builder ticket, of an old layout and of no project, when it is chosen, then its facts say so and it opens no ticket; one a session keeps cannot be deleted, and says why', async () => {
    server.use(get<WorktreesView>('/worktrees', listed));
    const user = userEvent.setup();
    openPage();

    const ops = await detailOf(user, 'OPS-9');
    expect(within(ops).getByText('Layout').nextElementSibling?.textContent).toBe('Old layout');
    expect(within(ops).getByText('Project').nextElementSibling?.textContent).toBe(
      'Not a project of yours',
    );
    expect(within(ops).queryByRole('link', { name: 'Open the ticket' })).toBeNull();
    await closeDetails(user);

    const pay77 = await detailOf(user, 'PAY-77');
    expect(
      within(pay77).getByText(
        'A session is queued or running here: it can be deleted once the session ends.',
      ),
    ).toBeTruthy();
    expect(within(pay77).getByRole('button', { name: 'Delete the worktree' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('Given a deletion the API refuses because a session started on it, when the member confirms it, then its refusal is said, the worktrees are read again and the detail says the session keeps it', async () => {
    let started = false;
    server.use(
      http.get(apiUrl('/worktrees'), () =>
        HttpResponse.json(worktreesView([worktreeView({ inUse: started })])),
      ),
      http.delete(apiUrl('/worktrees/:id'), () => {
        started = true;
        return refusal(409, {
          code: 'WORKTREE_IN_USE',
          message: 'A session of yours is queued or running on PAY-123',
        });
      }),
    );
    const user = userEvent.setup();
    openPage();

    const detail = await detailOf(user, 'PAY-123');
    await user.click(within(detail).getByRole('button', { name: 'Delete the worktree' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(
      await within(detail).findByText(
        'A session is queued or running here: it can be deleted once the session ends.',
      ),
    ).toBeTruthy();
    expect(within(detail).getByRole('button', { name: 'Delete the worktree' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('Given a deletion the API refuses, when the member confirms it, then its refusal is said in the detail', async () => {
    server.use(
      get<WorktreesView>('/worktrees', listed),
      http.delete(apiUrl('/worktrees/:id'), () =>
        refusal(409, { code: 'RUNNER_OFFLINE', message: 'Your machine is not connected' }),
      ),
    );
    const user = userEvent.setup();
    openPage();

    const detail = await detailOf(user, 'PAY-123');
    await user.click(within(detail).getByRole('button', { name: 'Delete the worktree' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await within(detail).findByText(/Your machine is not connected/)).toBeTruthy();
  });

  test('Given one deletion awaited and another the Runner failed, when the page reads them, then the first is Deleting and cannot be pressed, the other says why, and Refresh is not awaited', async () => {
    server.use(
      get<WorktreesView>(
        '/worktrees',
        worktreesView([
          worktreeView({ removal: { answer: 'waiting', failure: null } }),
          worktreeView({
            id: 'fedcba9876543210',
            ticket: 'PAY-77',
            branch: 'fix/PAY-77',
            path: '/Users/you/projects/checkout.tickets/slot-2/PAY-77',
            removal: {
              answer: 'none',
              failure: 'A session runs in the folder of slot 1: delete this worktree once it ends',
            },
          }),
        ]),
      ),
    );
    const user = userEvent.setup();
    openPage('/settings/worktrees/0123456789abcdef');

    expect((await rowOf('PAY-123')).textContent).toContain('Deleting');
    const pay123 = await openDetails(user);
    // Its spinner says Loading before its words.
    expect(within(pay123).getByRole('button', { name: /Delete the worktree$/ })).toHaveProperty(
      'disabled',
      true,
    );
    expect(within(pay123).getByRole('status', { name: 'Loading' })).toBeTruthy();
    await closeDetails(user);
    const pay77 = await detailOf(user, 'PAY-77');
    expect(
      within(pay77).getByText(
        'A session runs in the folder of slot 1: delete this worktree once it ends',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refresh', hidden: true })).toHaveProperty(
      'disabled',
      false,
    );
  });

  test('Given a worktree the Runner no longer lists, when its URL opens, then the page goes back to none chosen', async () => {
    server.use(get<WorktreesView>('/worktrees', listed));

    const { router } = openPage('/settings/worktrees/1111111111111111');

    await waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant(WORKTREES_PATH)));
  });

  test('Given a Runner online, when Refresh is pressed, then it is asked to list its worktrees again', async () => {
    let asked = 0;
    server.use(
      http.post(apiUrl('/worktrees/refresh'), () => {
        asked += 1;
        return new HttpResponse(null, { status: 202 });
      }),
    );
    openPage();

    expect(await screen.findByText('No worktree on this machine.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => expect(asked).toBe(1));
  });

  test('Given a Runner offline, when the page opens, then its last listing is shown, neither Refresh nor Delete can be pressed, and the note says why', async () => {
    mineAnswers(myRunnerView(runnerView({ online: false, state: 'offline' })));
    server.use(get<WorktreesView>('/worktrees', listed));
    const user = userEvent.setup();
    openPage();

    expect(await rowOf('PAY-123')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refresh' })).toHaveProperty('disabled', true);
    expect(
      screen.getByText(
        'Your machine is not connected: these are its worktrees as it last listed them.',
      ),
    ).toBeTruthy();
    const detail = await detailOf(user, 'PAY-123');
    expect(within(detail).getByRole('button', { name: 'Delete the worktree' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('Given an API that has not heard from the Runner since it started, when the page opens, then the list says they are not listed yet — and an offline Runner adds no note claiming a listing', async () => {
    mineAnswers(myRunnerView(runnerView({ online: false, state: 'offline' })));
    server.use(get<WorktreesView>('/worktrees', worktreesView([], { listedAt: null })));

    openPage();

    expect(
      await screen.findByText('Not listed yet: your machine lists them once it is connected.'),
    ).toBeTruthy();
    expect(screen.queryByText(/these are its worktrees as it last listed them/)).toBeNull();
  });
});

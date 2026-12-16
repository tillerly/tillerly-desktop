import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { actorView } from '@/mocks/fixtures/delivery';
import { localMeView, meView } from '@/mocks/fixtures/members';
import {
  myRunnerView,
  pairingRequestView,
  runnerView,
  worktreesView,
  worktreeView,
} from '@/mocks/fixtures/runner';
import { sessionView } from '@/mocks/fixtures/runs';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, pageInTenant } from '@/test/render';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { RUNNER_PATH, RUNNER_WORKTREE_ROUTE } from '@/lib/pages/paths/runner';
import { RunnerPage } from './RunnerPage';
import type { MeView } from '@tillerly/contracts/members/members.types';
import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import type { WorktreesView } from '@tillerly/contracts/worktrees/worktrees.types';

// Settings › Runner as the app routes it, over a mocked API: with no Runner, the code form, who
// asks with a code and pairing it; a Runner online, offline or outdated, Revoke and Pair another
// machine; the worktrees listed, chosen in the URL, refreshed and deleted; and the page in Tillerly
// Desktop (D180), where no command of npm is ever shown (D187).
//
// No Runner: that Tillerly Desktop pairs the machine, nothing to copy, **Code**, the caution,
// **Pair this Runner** disabled while empty; a whole code names the Runner asking with it and when,
// and only then can it be paired; a code no Runner asks with, or an API failing, cannot be paired;
// a code entered is sent at once and the Runner shown Connecting then Online; the link fills the
// code in and pairing takes it out of the URL; a refused code shows the API's message. A Runner
// online with its line, its resolvers busy, its sessions queued, its version and its slots; offline
// or outdated with what to do in Tillerly Desktop; **Revoke** and **Pair another machine** ask
// first, naming the sessions that stop. The worktrees: none chosen, one chosen with its facts, what
// Delete loses and Open the ticket; one of no Builder ticket, old layout and no project; one a
// session keeps; a refused deletion; one awaited and another failed; one no longer listed back to
// none chosen; Refresh; offline; not listed yet. In Tillerly Desktop (the bridge stubbed): **Open
// This machine** calls the bridge, and a person holding `local` alone is offered no other machine
// (D185).

type User = ReturnType<typeof userEvent.setup>;

// GET /runners/mine answering what the test says now: a pairing changes it while the page is open.
const mineAnswers = (first: MyRunnerView) => {
  let current = first;
  server.use(http.get(apiUrl('/runners/mine'), () => HttpResponse.json(current)));
  return (next: MyRunnerView) => {
    current = next;
  };
};

const CODE = 'K7QM-3XWD';

// The worktree of the URL, if any, as the router gives it to the page: one component for both routes,
// as the app's PageRoute is, so that choosing a worktree keeps the page mounted.
const RunnerRoute = () => {
  const { id = null } = useParams();
  return (
    <TooltipProvider>
      <RunnerPage worktreeId={id} />
    </TooltipProvider>
  );
};

// The page as the app routes it, in the app's providers (its copy buttons have a tooltip), who is
// asking already read — a member online, as the shell renders it —; a Builder ticket's page stands for
// the Builder.
const openPage = (route: string = RUNNER_PATH, me: MeView = meView()) =>
  renderRoutes(
    [
      { path: RUNNER_PATH, element: <RunnerRoute /> },
      { path: RUNNER_WORKTREE_ROUTE, element: <RunnerRoute /> },
      { path: '/builder/:id', element: <p>The Builder ticket</p> },
    ],
    route,
    me,
  );

// GET /runs of the member: their sessions running, then queued.
const sessions = (active: RunView[]) =>
  http.get(apiUrl('/runs'), ({ request }) => {
    const status = new URL(request.url).searchParams.get('status');
    return HttpResponse.json({
      items: active.filter((run) => run.status === status),
      next: null,
    });
  });

// Two resolvers and the triage, nothing running nor asked; no worktree listed; and a Runner asking
// with any code typed, bea-macbook, twelve seconds ago (D77) — unless a test says otherwise.
beforeEach(() => {
  server.use(
    get('/actors', [actorView('resolver', 2), actorView('triage')]),
    sessions([]),
    get('/human-actions', { items: [], next: null }),
    http.get(apiUrl('/worktrees'), () => HttpResponse.json(worktreesView([]))),
    http.get(apiUrl('/runners/pairings/:code'), () => HttpResponse.json(pairingRequestView())),
  );
});

const ASKING = 'Runner named “bea-macbook”';
// No command of npm on the page, in a browser or in the application (D187): the Runner reaches a person
// only inside Tillerly Desktop.
const NPM = /npm i -g|npx -y/;
const PAIRS_ITSELF =
  'On the machine your sessions should run on, open Tillerly Desktop and sign in: it pairs that machine by itself.';
const PAIRS_ANOTHER =
  'On the other machine, open Tillerly Desktop and sign in: it pairs that machine by itself.';

// PUT /runners/mine: what the member sent, and the Runner it pairs, which the next read answers.
const pairingAnswers = (answer: (next: MyRunnerView) => void, paired: MyRunnerView) => {
  const sent: unknown[] = [];
  server.use(
    http.put(apiUrl('/runners/mine'), async ({ request }) => {
      sent.push(await request.json());
      answer(paired);
      return HttpResponse.json(paired);
    }),
  );
  return sent;
};

const connecting = myRunnerView(
  runnerView({
    online: false,
    state: 'connecting',
    lastSeenAt: null,
    pairedAt: new Date().toISOString(),
  }),
);

// The figure a Fact of the Runner's line says under its label.
const factOf = (label: string): string | null | undefined =>
  screen.getByText(label).nextElementSibling?.textContent;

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

describe('Settings › Runner, with no Runner paired', () => {
  test('Given no Runner, when the page opens, then it shows the command that installs the Runner and opens its app against this control plane (D157), the terminal’s for a machine without a desktop, what it needs, and asks for the code it prints, with the caution — and no detail pane', async () => {
    mineAnswers(myRunnerView(null));

    openPage();

    expect(await screen.findByRole('heading', { name: 'No Runner paired' })).toBeTruthy();
    expect(screen.getByText('Your queued sessions wait until you pair one.')).toBeTruthy();
    expect(screen.getByText(PAIRS_ITSELF)).toBeTruthy();
    expect(screen.queryByText(NPM)).toBeNull();
    expect(screen.queryByRole('button', { name: /Copy/ })).toBeNull();
    expect(
      screen.getByText(
        'Pair only a Runner you started yourself: it runs your sessions, with your credentials.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pair this Runner' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.queryByRole('button', DETAILS)).toBeNull();
  });

  test('Given the code its Runner printed, when the member enters it and pairs, then it is sent at once, and the page shows the Runner connecting, then online', async () => {
    const answer = mineAnswers(myRunnerView(null));
    const sent = pairingAnswers(answer, connecting);
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair this Runner' }));

    expect(await screen.findByText(/^Connecting · paired /)).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: false }]);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByText(/Your queued sessions wait for it/)).toBeNull();
    answer(myRunnerView(runnerView()));
    expect(await screen.findByText(/^Online · paired /, {}, { timeout: 4_000 })).toBeTruthy();
  });

  test('Given the link its Runner printed, when the page opens from it, then the code is filled in, and pairing takes it out of the URL', async () => {
    const answer = mineAnswers(myRunnerView(null));
    const sent = pairingAnswers(answer, connecting);
    const { router } = openPage(`${RUNNER_PATH}?code=${CODE}`);

    expect(await screen.findByRole('textbox', { name: 'Code' })).toHaveProperty('value', CODE);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair this Runner' }));

    expect(await screen.findByText(/^Connecting · paired /)).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: false }]);
    expect(router.state.location.search).toBe('');
  });

  test('Given a code the API refuses, when the member pairs, then its message is shown under the code, which stays to be corrected', async () => {
    mineAnswers(myRunnerView(null));
    server.use(
      http.put(apiUrl('/runners/mine'), () =>
        refusal(404, {
          code: 'PAIRING_CODE_REFUSED',
          message: 'This code is unknown or expired: enter the one your Runner prints now',
        }),
      ),
    );
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair this Runner' }));

    expect(
      await screen.findByText(
        /This code is unknown or expired: enter the one your Runner prints now/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Code' })).toHaveProperty('value', CODE);
    expect(screen.getByText('No Runner paired')).toBeTruthy();
  });

  test('Given a whole code typed, when the page reads who asks with it, then it names the Runner as it calls itself and when it asked, and only then can it be paired', async () => {
    mineAnswers(myRunnerView(null));
    const read: string[] = [];
    server.use(
      http.get(apiUrl('/runners/pairings/:code'), ({ params }) => {
        read.push(String(params.code));
        return HttpResponse.json(pairingRequestView());
      }),
    );
    openPage();
    const code = await screen.findByRole('textbox', { name: 'Code' });

    await userEvent.type(code, CODE.slice(0, 4));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(read).toEqual([]);
    expect(screen.queryByText(ASKING)).toBeNull();
    expect(screen.getByRole('button', { name: 'Pair this Runner' })).toHaveProperty(
      'disabled',
      true,
    );
    await userEvent.type(code, CODE.slice(4));

    expect(await screen.findByText(ASKING)).toBeTruthy();
    expect(screen.getByText('Asked just now')).toBeTruthy();
    expect(read).toEqual([CODE]);
    expect(screen.getByRole('button', { name: 'Pair this Runner' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  test('Given a code no Runner asks with, when the page reads it, then it says so, and it cannot be paired', async () => {
    mineAnswers(myRunnerView(null));
    server.use(
      http.get(apiUrl('/runners/pairings/:code'), () =>
        refusal(404, {
          code: 'PAIRING_CODE_REFUSED',
          message: 'This code is unknown or expired: enter the one your Runner prints now',
        }),
      ),
    );
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);

    expect(await screen.findByText('This code is not one a Runner is asking with.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pair this Runner' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('Given the API failing to say who asks with a code, when the page reads it, then its failure is said, and it cannot be paired', async () => {
    mineAnswers(myRunnerView(null));
    server.use(
      http.get(apiUrl('/runners/pairings/:code'), () =>
        refusal(500, { code: 'INTERNAL_ERROR', message: 'The database is locked' }),
      ),
    );
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);

    expect(await screen.findByText(/The database is locked/)).toBeTruthy();
    expect(screen.queryByText('This code is not one a Runner is asking with.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pair this Runner' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('Given the API refusing to say whose Runner it is, when the page opens, then it says it could not be read', async () => {
    server.use(
      http.get(apiUrl('/runners/mine'), () =>
        refusal(500, { code: 'INTERNAL_ERROR', message: 'The database is locked' }),
      ),
    );

    openPage();

    expect(await screen.findByText(/The database is locked/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Runner' })).toBeTruthy();
  });
});

describe('Settings › Runner, with a Runner paired', () => {
  test('Given a Runner online, a resolver at work and a session queued, when the page opens, then it shows its machine, Online, when it was paired and last seen, the resolvers busy, the queued sessions, its version and its slots', async () => {
    server.use(
      get('/runners/mine', myRunnerView(runnerView({ runningSessions: 1 }))),
      sessions([
        sessionView({
          id: 'run-143',
          actorType: 'resolver',
          slot: 1,
          status: 'running',
          targetTicketKey: 'PAY-143',
          startedAt: new Date(Date.now() - 12 * 60_000).toISOString(),
        }),
        sessionView({ id: 'run-9', actorType: 'triage', slot: 1, status: 'queued' }),
      ]),
    );

    openPage();

    expect(await screen.findByRole('heading', { name: 'MacBook-Pro-Dora' })).toBeTruthy();
    expect(screen.getByText(/^Online · paired .+ · last seen just now$/)).toBeTruthy();
    await screen.findByText('Resolvers busy');
    expect(factOf('Resolvers busy')).toBe('1 / 2');
    expect(factOf('Queued')).toBe('1');
    expect(factOf('Version')).toBe('0.1.0');
    const slots = screen.getByRole('region', { name: 'Slots' });
    const resolver = within(slots).getByRole('link', { name: /^Resolver 1/ });
    expect(resolver.getAttribute('href')).toBe(pageInTenant('/runs/run-143'));
    expect(resolver.textContent).toContain('PAY-143 · 12m');
    expect(within(slots).getByText('Resolver 2')).toBeTruthy();
    expect(within(slots).getByRole('link', { name: /^Triage/ }).textContent).toContain('queued');
    expect(screen.queryByText(/Your queued sessions wait for it/)).toBeNull();
  });

  test('Given a Runner offline, when the page opens, then it says so, and where to start it', async () => {
    server.use(get('/runners/mine', myRunnerView(runnerView({ online: false, state: 'offline' }))));

    openPage();

    expect(await screen.findByText(/^Offline · paired /)).toBeTruthy();
    expect(
      screen.getByText('Your queued sessions wait for it: start it on MacBook-Pro-Dora.'),
    ).toBeTruthy();
  });

  test('Given a Runner refused at its hello for a wire too old, when the page opens, then it says to update Tillerly Desktop there, with no command, and not where to start it as it is (D117, D187)', async () => {
    server.use(
      get(
        '/runners/mine',
        myRunnerView(
          runnerView({ online: false, state: 'offline', outdated: true, version: '0.0.9' }),
        ),
      ),
    );
    openPage();

    expect(
      await screen.findByText(
        'MacBook-Pro-Dora is too old for this control plane, and stopped: your queued sessions wait for it.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Update Tillerly Desktop there, then open it again.')).toBeTruthy();
    expect(factOf('Version')).toBe('0.0.9');
    expect(screen.queryByText(/start it on MacBook-Pro-Dora/)).toBeNull();
    expect(screen.queryByText(NPM)).toBeNull();
  });

  test('Given a Runner that has said no version yet, when the page opens, then its version is not said yet', async () => {
    server.use(get('/runners/mine', myRunnerView(runnerView({ version: null }))));

    openPage();

    await screen.findByText('Version');
    expect(factOf('Version')).toBe('Not said yet');
  });

  test('Given a Runner offline, when the page opens in a browser, then it says to open Tillerly Desktop there, with no command (D187)', async () => {
    server.use(get('/runners/mine', myRunnerView(runnerView({ online: false, state: 'offline' }))));
    openPage();

    expect(
      await screen.findByText('Open Tillerly Desktop there: it starts its Runner.'),
    ).toBeTruthy();
    expect(screen.queryByText(NPM)).toBeNull();
    expect(screen.queryByRole('button', { name: /Copy/ })).toBeNull();
  });

  test('Given a Runner running two sessions, when the member revokes it, then the dialog says they stop, and only then is it revoked', async () => {
    const answer = mineAnswers(myRunnerView(runnerView({ runningSessions: 2 })));
    let revoked = false;
    server.use(
      http.delete(apiUrl('/runners/mine'), () => {
        revoked = true;
        answer(myRunnerView(null));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Revoke MacBook-Pro-Dora?')).toBeTruthy();
    expect(within(dialog).getByText('Its 2 running sessions are stopped.')).toBeTruthy();
    expect(revoked).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Revoke' }));

    expect(await screen.findByText('No Runner paired')).toBeTruthy();
    expect(revoked).toBe(true);
  });

  test('Given a Runner paired, when the member pairs another machine under the detail, then pairing asks first, saying this one is revoked and its sessions stop, and the form starts over', async () => {
    const user = userEvent.setup();
    const answer = mineAnswers(myRunnerView(runnerView({ runningSessions: 1 })));
    const sent = pairingAnswers(
      answer,
      myRunnerView(
        runnerView({
          name: 'second-machine',
          online: false,
          state: 'connecting',
          lastSeenAt: null,
          pairedAt: new Date().toISOString(),
        }),
      ),
    );
    openPage();

    const details = await openDetails(user);
    const pairing = within(details).getByRole('region', { name: 'Pair another machine' });
    expect(
      within(pairing).getByText('Pairing another machine revokes MacBook-Pro-Dora.'),
    ).toBeTruthy();
    expect(within(pairing).getByText(PAIRS_ANOTHER)).toBeTruthy();
    expect(within(pairing).queryByText(NPM)).toBeNull();
    await user.type(within(pairing).getByRole('textbox', { name: 'Code' }), CODE);
    await within(pairing).findByText(ASKING);
    await user.click(within(pairing).getByRole('button', { name: 'Pair this Runner' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText(
        'Pairing it revokes MacBook-Pro-Dora. Its running session is stopped.',
      ),
    ).toBeTruthy();
    expect(sent).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Pair this Runner' }));

    expect(
      await screen.findByRole('heading', { name: 'second-machine', hidden: true }),
    ).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: true }]);
    expect(
      within(screen.getByRole('dialog', DETAILS)).getByRole('textbox', { name: 'Code' }),
    ).toHaveProperty('value', '');
  });

  test('Given a Runner paired, when the link of another Runner opens the page, then the detail is open with its code filled in', async () => {
    mineAnswers(myRunnerView(runnerView()));
    openPage(`${RUNNER_PATH}?code=${CODE}`);

    const details = await screen.findByRole('dialog', DETAILS);
    expect(within(details).getByRole('textbox', { name: 'Code' })).toHaveProperty('value', CODE);
  });

  // Read again before the pairing's own success, the Runner would remount the form with the link's
  // code, spent — "This code is not one a Runner is asking with." under a pairing that worked.
  test('Given the link of another Runner opened the page, when the member pairs it, then the form starts over empty and says nothing of the code it spent', async () => {
    const user = userEvent.setup();
    const answer = mineAnswers(myRunnerView(runnerView()));
    const sent = pairingAnswers(
      answer,
      myRunnerView(
        runnerView({
          name: 'second-machine',
          lastSeenAt: null,
          pairedAt: new Date().toISOString(),
        }),
      ),
    );
    openPage(`${RUNNER_PATH}?code=${CODE}`);

    const details = await screen.findByRole('dialog', DETAILS);
    await within(details).findByText(ASKING);
    await user.click(within(details).getByRole('button', { name: 'Pair this Runner' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Pair this Runner' }));

    expect(
      await screen.findByRole('heading', { name: 'second-machine', hidden: true }),
    ).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: true }]);
    const after = screen.getByRole('dialog', DETAILS);
    await waitFor(() =>
      expect(within(after).getByRole('textbox', { name: 'Code' })).toHaveProperty('value', ''),
    );
    expect(within(after).queryByText('This code is not one a Runner is asking with.')).toBeNull();
  });
});

describe("Settings › Runner, the worktrees of the member's Runner (D84)", () => {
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
      pageInTenant('/settings/runner/worktrees/0123456789abcdef'),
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
        refusal(409, { code: 'RUNNER_OFFLINE', message: 'Your Runner is not connected' }),
      ),
    );
    const user = userEvent.setup();
    openPage();

    const detail = await detailOf(user, 'PAY-123');
    await user.click(within(detail).getByRole('button', { name: 'Delete the worktree' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );

    expect(await within(detail).findByText(/Your Runner is not connected/)).toBeTruthy();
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
    openPage('/settings/runner/worktrees/0123456789abcdef');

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

    const { router } = openPage('/settings/runner/worktrees/1111111111111111');

    await waitFor(() => expect(router.state.location.pathname).toBe(pageInTenant(RUNNER_PATH)));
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
        'Your Runner is not connected: these are its worktrees as it last listed them.',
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
      await screen.findByText('Not listed yet: your Runner lists them once it is connected.'),
    ).toBeTruthy();
    expect(screen.queryByText(/these are its worktrees as it last listed them/)).toBeNull();
  });
});

describe('Settings › Runner in Tillerly Desktop (D180)', () => {
  // The application's bridge, as its preload exposes it: This machine opened.
  let opened = 0;
  beforeEach(() => {
    opened = 0;
    vi.stubGlobal('tillerlyDesktop', {
      openThisMachine: () => {
        opened += 1;
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('Given no Runner, when the page opens in the application, then it says this machine pairs itself and opens This machine, never npm’s commands; the code’s form stays for a Runner started from a checkout', async () => {
    const user = userEvent.setup();
    mineAnswers(myRunnerView(null));

    openPage();

    expect(
      await screen.findByText('This machine pairs itself once you’re signed in.'),
    ).toBeTruthy();
    expect(screen.queryByText(NPM)).toBeNull();
    expect(screen.getByRole('button', { name: 'Pair this Runner' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Open This machine' }));
    expect(opened).toBe(1);
  });

  test('Given a Runner paired, when Pair another machine opens in the application, then it says to open Tillerly Desktop on the other machine and sign in, never npm’s commands; the code’s field stays for a Runner started by hand', async () => {
    const user = userEvent.setup();
    server.use(get('/runners/mine', myRunnerView(runnerView({}))));
    openPage();

    const details = await openDetails(user);
    const pairing = within(details).getByRole('region', { name: 'Pair another machine' });
    expect(within(pairing).getByText(PAIRS_ANOTHER)).toBeTruthy();
    expect(within(pairing).queryByText(NPM)).toBeNull();
    expect(within(pairing).getByRole('textbox', { name: 'Code' })).toBeTruthy();
  });

  test('Given the person of this machine, holding `local` alone, when the details of their Runner open, then no other machine is offered: none reaches this machine’s API (D185)', async () => {
    const user = userEvent.setup();
    server.use(get('/runners/mine', myRunnerView(runnerView({}))));
    openPage(RUNNER_PATH, localMeView);

    const details = await openDetails(user);

    expect(within(details).queryByRole('region', { name: 'Pair another machine' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
  });

  test('Given the person of this machine and no Runner, when the page opens, then Tillerly is getting the machine ready: no code, nothing to pair, This machine says where it is (D205)', async () => {
    const user = userEvent.setup();
    mineAnswers(myRunnerView(null));
    openPage(RUNNER_PATH, localMeView);

    expect(await screen.findByRole('heading', { name: 'Getting this machine ready' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Code' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pair this Runner' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Open This machine' }));
    expect(opened).toBe(1);
  });

  test('Given the person of this machine and their Runner offline, when the page opens, then Tillerly is getting it ready again: nothing to start (D205)', async () => {
    server.use(get('/runners/mine', myRunnerView(runnerView({ online: false, state: 'offline' }))));
    openPage(RUNNER_PATH, localMeView);

    expect(
      await screen.findByText(
        'Tillerly is getting this machine ready again. Your queued sessions wait.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Start it from This machine.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open This machine' })).toBeTruthy();
  });

  test('Given a Runner offline, when the page opens in the application, then it says to start it from This machine, never the service’s commands', async () => {
    const user = userEvent.setup();
    server.use(get('/runners/mine', myRunnerView(runnerView({ online: false, state: 'offline' }))));

    openPage();

    expect(await screen.findByText('Start it from This machine.')).toBeTruthy();
    expect(screen.queryByText(NPM)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Open This machine' }));
    expect(opened).toBe(1);
  });
});

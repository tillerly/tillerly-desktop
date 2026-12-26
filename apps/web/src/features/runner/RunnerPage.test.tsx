import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { localMeView, meView } from '@/mocks/fixtures/members';
import { myRunnerView, pairingRequestView, runnerView } from '@/mocks/fixtures/runner';
import { sessionView } from '@/mocks/fixtures/runs';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { stubDesktopBridge } from '@/test/desktop-bridge';
import { renderRoutes } from '@/test/render';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { runnerKeys } from '@/lib/query/keys/runner';
import { TENANT_ROUTE, tenantPathOf } from '@/lib/pages/tenant-paths';
import { RunnerPage } from './RunnerPage';
import type { MeView } from '@tillerly/contracts/members/members.types';
import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// Settings › This machine as the app routes it (D206), over a mocked API. In a browser: with no machine, the
// code form, who asks with a code and pairing it; one ready, paused, offline or outdated, Revoke and Pair
// another machine; and that its settings are the application's. In Tillerly Desktop, the bridge played by
// the test: the machine's state and why it failed, its variables, what it confirmed, the notifications, the
// sandbox's folders and the logs, each change asked of the application.

// GET /runners/mine answering what the test says now: a pairing changes it while the page is open.
const mineAnswers = (first: MyRunnerView) => {
  let current = first;
  server.use(http.get(apiUrl('/runners/mine'), () => HttpResponse.json(current)));
  return (next: MyRunnerView) => {
    current = next;
  };
};

const CODE = 'K7QM-3XWD';

// The page as the app routes it, who is asking already read — a member online, as the shell renders it.
const openPage = (route: string = RUNNER_PATH, me: MeView = meView()) =>
  renderRoutes([{ path: RUNNER_PATH, element: <RunnerPage /> }], route, me);

// GET /runs of the member: their sessions running, then queued.
const sessions = (active: RunView[]) =>
  http.get(apiUrl('/runs'), ({ request }) => {
    const status = new URL(request.url).searchParams.get('status');
    return HttpResponse.json({
      items: active.filter((run) => run.status === status),
      next: null,
    });
  });

// Nothing running; and a Runner asking with any code typed, bea-macbook, twelve seconds ago (D77) —
// unless a test says otherwise.
beforeEach(() => {
  server.use(
    sessions([]),
    http.get(apiUrl('/runners/pairings/:code'), () => HttpResponse.json(pairingRequestView())),
  );
});

const ASKING = 'Machine named “bea-macbook”';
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

// The machine the member pairs in place of theirs.
const SECOND = myRunnerView(
  runnerView({
    name: 'second-machine',
    online: false,
    state: 'connecting',
    lastSeenAt: null,
    pairedAt: new Date().toISOString(),
  }),
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Settings › This machine in a browser, with none paired', () => {
  test('Given no Runner, when the page opens, then it says that Tillerly Desktop pairs a machine by itself, with no command, and asks for the code a Runner prints, with the caution', async () => {
    mineAnswers(myRunnerView(null));

    openPage();

    expect(await screen.findByRole('heading', { name: 'No machine paired' })).toBeTruthy();
    expect(screen.getByText('Your queued sessions wait until you pair one.')).toBeTruthy();
    expect(screen.getByText(PAIRS_ITSELF)).toBeTruthy();
    expect(screen.queryByText(NPM)).toBeNull();
    expect(screen.queryByRole('button', { name: /Copy/ })).toBeNull();
    expect(
      screen.getByText(
        'Pair only a machine where you started Tillerly yourself: it runs your sessions, with your credentials.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pair with this code' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  test('Given the code its Runner printed, when the member enters it and pairs, then it is sent at once, and the page shows the Runner connecting, then online', async () => {
    const answer = mineAnswers(myRunnerView(null));
    const sent = pairingAnswers(answer, connecting);
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair with this code' }));

    expect(await screen.findByText('Connecting…')).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: false }]);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByText(/Your queued sessions wait for/)).toBeNull();
    answer(myRunnerView(runnerView()));
    expect(await screen.findByText('Ready', {}, { timeout: 4_000 })).toBeTruthy();
  });

  test('Given the link its Runner printed, when the page opens from it, then the code is filled in, and pairing takes it out of the URL', async () => {
    const answer = mineAnswers(myRunnerView(null));
    const sent = pairingAnswers(answer, connecting);
    const { router } = openPage(`${RUNNER_PATH}?code=${CODE}`);

    expect(await screen.findByRole('textbox', { name: 'Code' })).toHaveProperty('value', CODE);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair with this code' }));

    expect(await screen.findByRole('heading', { name: 'Connecting…' })).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: false }]);
    expect(router.state.location.search).toBe('');
    // The code is spent: the way to pair another machine is closed, never open on it.
    const another = screen.getByRole('button', { name: 'Pair another machine' });
    expect(another.getAttribute('aria-expanded')).toBe('false');
  });

  test('Given the link its Runner printed, when the page reads the Runner paired before the pairing answers, then the way to pair another machine is closed all the same, never open on the code it spent', async () => {
    const answer = mineAnswers(myRunnerView(null));
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.put(apiUrl('/runners/mine'), async () => {
        answer(connecting);
        await held;
        return HttpResponse.json(connecting);
      }),
    );
    const { router, client } = openPage(`${RUNNER_PATH}?code=${CODE}`);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair with this code' }));

    // The page's own read of the Runner answers first, as its polling may.
    await act(() => client.invalidateQueries({ queryKey: runnerKeys.mine }));
    expect(await screen.findByRole('heading', { name: 'Connecting…' })).toBeTruthy();
    release();

    await waitFor(() => expect(router.state.location.search).toBe(''));
    const another = screen.getByRole('button', { name: 'Pair another machine' });
    await waitFor(() => expect(another.getAttribute('aria-expanded')).toBe('false'));
  });

  test('Given a code the API refuses, when the member pairs, then its message is shown under the code, which stays to be corrected', async () => {
    mineAnswers(myRunnerView(null));
    server.use(
      http.put(apiUrl('/runners/mine'), () =>
        refusal(404, {
          code: 'PAIRING_CODE_REFUSED',
          message: 'This code is unknown or expired: enter the one your machine prints now',
        }),
      ),
    );
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);
    await screen.findByText(ASKING);
    await userEvent.click(screen.getByRole('button', { name: 'Pair with this code' }));

    expect(
      await screen.findByText(
        /This code is unknown or expired: enter the one your machine prints now/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Code' })).toHaveProperty('value', CODE);
    expect(screen.getByText('No machine paired')).toBeTruthy();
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
    expect(screen.getByRole('button', { name: 'Pair with this code' })).toHaveProperty(
      'disabled',
      true,
    );
    await userEvent.type(code, CODE.slice(4));

    expect(await screen.findByText(ASKING)).toBeTruthy();
    expect(screen.getByText('Asked just now')).toBeTruthy();
    expect(read).toEqual([CODE]);
    expect(screen.getByRole('button', { name: 'Pair with this code' })).toHaveProperty(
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
          message: 'This code is unknown or expired: enter the one your machine prints now',
        }),
      ),
    );
    openPage();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Code' }), CODE);

    expect(await screen.findByText('This code is not one a machine is asking with.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pair with this code' })).toHaveProperty(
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
    expect(screen.queryByText('This code is not one a machine is asking with.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pair with this code' })).toHaveProperty(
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
    expect(screen.getByRole('heading', { level: 1, name: 'This machine' })).toBeTruthy();
  });
});

describe('Settings › This machine in a browser, with one paired', () => {
  const offline = runnerView({ online: false, state: 'offline' });

  test('Given a machine ready with two sessions running, when the page opens, then it says so, its name and version, Pause and Revoke, and that its settings are the application’s', async () => {
    server.use(get('/runners/mine', myRunnerView(runnerView({ runningSessions: 2 }))));

    openPage();

    expect(await screen.findByRole('heading', { name: 'Ready · 2 sessions running' })).toBeTruthy();
    expect(screen.getByText('MacBook-Pro-Dora · Tillerly 0.1.0')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(
      screen.getByText('Open Tillerly Desktop on that machine to change its settings.'),
    ).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Variables' })).toBeNull();
  });

  test('Given the person’s sessions paused, when one waits, then the head says it', async () => {
    mineAnswers(myRunnerView(runnerView(), true));
    server.use(
      sessions([sessionView({ id: 'run-9', actorType: 'triage', slot: 1, status: 'queued' })]),
    );
    openPage();

    expect(await screen.findByRole('heading', { name: 'Paused · 1 session waiting' })).toBeTruthy();
  });

  test('Given a machine that has said no version yet, when the page opens, then it is named alone', async () => {
    server.use(get('/runners/mine', myRunnerView(runnerView({ version: null }))));

    openPage();

    expect(await screen.findByText('MacBook-Pro-Dora')).toBeTruthy();
  });

  test('Given a machine offline, when the page opens, then it says so and to open Tillerly Desktop there, with no command (D187)', async () => {
    server.use(get('/runners/mine', myRunnerView(offline)));
    openPage();

    expect(await screen.findByRole('heading', { name: 'Offline' })).toBeTruthy();
    expect(screen.getByText('Your queued sessions wait for MacBook-Pro-Dora.')).toBeTruthy();
    expect(screen.getByText(/^Open Tillerly Desktop there\./)).toBeTruthy();
    expect(screen.queryByText(NPM)).toBeNull();
  });

  test('Given a machine refused at its hello for a wire too old, when the page opens, then it says to update Tillerly Desktop there, and not where to start it as it is (D117, D187)', async () => {
    server.use(
      get(
        '/runners/mine',
        myRunnerView(runnerView({ online: false, state: 'offline', outdated: true })),
      ),
    );
    openPage();

    expect(
      await screen.findByText(
        'MacBook-Pro-Dora is too old for this control plane, and stopped: your queued sessions wait for it.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Update Tillerly Desktop there, then open it again.')).toBeTruthy();
    expect(screen.queryByText('Your queued sessions wait for MacBook-Pro-Dora.')).toBeNull();
  });

  test('Given a machine running two sessions, when the member revokes it, then the dialog says they stop, and only then is it revoked', async () => {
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

    expect(await screen.findByText('No machine paired')).toBeTruthy();
    expect(revoked).toBe(true);
  });

  test('Given a machine paired, when the member pairs another, then pairing asks first, saying this one is revoked and its sessions stop, and the form starts over', async () => {
    const user = userEvent.setup();
    const answer = mineAnswers(myRunnerView(runnerView({ runningSessions: 1 })));
    const sent = pairingAnswers(answer, SECOND);
    openPage();

    const pairing = await screen.findByRole('region', { name: 'Pair another machine' });
    await user.click(within(pairing).getByRole('button', { name: 'Pair another machine' }));
    expect(
      within(pairing).getByText('Pairing another machine revokes MacBook-Pro-Dora.'),
    ).toBeTruthy();
    expect(within(pairing).getByText(PAIRS_ANOTHER)).toBeTruthy();
    expect(within(pairing).queryByText(NPM)).toBeNull();
    await user.type(within(pairing).getByRole('textbox', { name: 'Code' }), CODE);
    await within(pairing).findByText(ASKING);
    await user.click(within(pairing).getByRole('button', { name: 'Pair with this code' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText(
        'Pairing it revokes MacBook-Pro-Dora. Its running session is stopped.',
      ),
    ).toBeTruthy();
    expect(sent).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Pair this machine' }));

    expect(await screen.findByText(/^second-machine/)).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: true }]);
    expect(within(pairing).getByRole('textbox', { name: 'Code' })).toHaveProperty('value', '');
  });

  // Read again before the pairing's own success, the Runner would remount the form with the link's
  // code, spent — "This code is not one a machine is asking with." under a pairing that worked.
  test('Given the link of another Runner, when it opens the page, then the form is open with its code; paired, it starts over empty and says nothing of the code it spent', async () => {
    const user = userEvent.setup();
    const answer = mineAnswers(myRunnerView(runnerView()));
    const sent = pairingAnswers(answer, SECOND);
    openPage(`${RUNNER_PATH}?code=${CODE}`);

    const pairing = await screen.findByRole('region', { name: 'Pair another machine' });
    expect(within(pairing).getByRole('textbox', { name: 'Code' })).toHaveProperty('value', CODE);
    await within(pairing).findByText(ASKING);
    await user.click(within(pairing).getByRole('button', { name: 'Pair with this code' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Pair this machine' }));

    expect(await screen.findByText(/^second-machine/)).toBeTruthy();
    expect(sent).toEqual([{ code: CODE, replace: true }]);
    await waitFor(() =>
      expect(within(pairing).getByRole('textbox', { name: 'Code' })).toHaveProperty('value', ''),
    );
    expect(
      within(pairing).queryByText('This code is not one a machine is asking with.'),
    ).toBeNull();
  });

  test('Given the person of this machine, holding `local` alone, then no other machine is offered nor this one revoked; with none yet, or offline, Tillerly gets it ready by itself (D205)', async () => {
    const answer = mineAnswers(myRunnerView(null));
    const { unmount } = openPage(RUNNER_PATH, localMeView);
    expect(await screen.findByRole('heading', { name: 'Getting this machine ready' })).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Code' })).toBeNull();
    unmount();

    answer(myRunnerView(offline));
    openPage(RUNNER_PATH, localMeView);
    expect(
      await screen.findByText(
        'Tillerly is getting this machine ready again. Your queued sessions wait.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Pair another machine' })).toBeNull();
  });
});

describe('Settings › This machine in Tillerly Desktop (D206)', () => {
  beforeEach(() => {
    mineAnswers(myRunnerView(runnerView()));
  });

  const row = (name: string) => screen.findByRole('region', { name });

  test('Given the machine ready, when the page opens, then its settings are rows: a variable by name, its value never shown; what it confirmed; the notifications; the sandbox closed; the logs', async () => {
    stubDesktopBridge(desktopMachine());
    openPage(RUNNER_PATH, localMeView);

    expect(await screen.findByRole('heading', { name: 'Ready' })).toBeTruthy();
    expect(screen.getByText('acme-macbook · Tillerly 0.1.0')).toBeTruthy();
    expect((await row('Variables')).textContent).toContain('NPM_TOKEN••••••••');
    expect((await row('Confirmed commands')).textContent).toContain('docker compose up');
    const notifications = await row('Notifications');
    // Outside a tenant, as an organization's member: the person's machines.
    expect(
      within(notifications).getByText('What your machines tell you. The same on each of them.'),
    ).toBeTruthy();
    expect(within(notifications).getByRole('checkbox', { name: 'Build failed' }).ariaChecked).toBe(
      'true',
    );
    const sessionFailed = within(notifications).getByRole('checkbox', { name: 'Session failed' });
    expect(sessionFailed.ariaChecked).toBe('false');
    // What it tells, read beside it: another agent's session in error, off until turned on (D161).
    expect(
      document.getElementById(sessionFailed.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toBe(
      'A session of the planner, the triage or the publisher ended in error. Off until you turn it on.',
    );
    const sandbox = await row('Sandbox');
    expect(
      within(sandbox).getByRole('button', {
        name: '1 folder they may write · 0 folders they never read · 0 folders their links may lead to',
      }),
    ).toBeTruthy();
    expect(within(sandbox).queryByText('/Users/dora/.cargo')).toBeNull();
    expect(screen.queryByText(/Open Tillerly Desktop/)).toBeNull();
  });

  test('Given the person’s own tenant, when the page opens, then the notifications speak of this machine, not of their machines', async () => {
    stubDesktopBridge(desktopMachine());
    renderRoutes(
      [{ path: `${TENANT_ROUTE}${RUNNER_PATH}`, element: <RunnerPage /> }],
      tenantPathOf('tenant-ada', RUNNER_PATH),
      localMeView,
    );

    expect(
      within(await row('Notifications')).getByText('What this machine tells you.'),
    ).toBeTruthy();
  });

  test('Given a machine that can’t run sessions, then the head says why, with Try again and the logs, each asked of the application', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(
      desktopMachine({
        phase: 'failed',
        why: { kind: 'ends', reason: null },
        actions: ['try_again', 'show_logs'],
      }),
    );
    openPage(RUNNER_PATH, localMeView);

    expect(
      await screen.findByRole('heading', { name: 'Tillerly can’t run sessions' }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'What runs them on this machine stops as soon as it starts. The logs say why.',
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await user.click(screen.getAllByRole('button', { name: 'Show the logs' })[0] as HTMLElement);
    expect(bridge.asked.actions).toEqual(['try_again', 'show_logs']);

    act(() => bridge.tell(desktopMachine()));
    expect(await screen.findByRole('heading', { name: 'Ready' })).toBeTruthy();
  });

  test('Given sessions waiting for this machine’s confirmation, when the page opens, then a notice says so, its button opens the window again — once closed — and the head offers no second one (D220)', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(
      desktopMachine({ confirmationsWaiting: 2, actions: ['show_logs', 'open_confirmation'] }),
    );
    openPage(RUNNER_PATH, localMeView);

    expect(
      await screen.findByText('2 sessions wait for you to confirm what they run on this machine.'),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Confirm on this machine' }));
    expect(bridge.asked.actions).toEqual(['open_confirmation']);

    act(() => bridge.tell(desktopMachine()));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Confirm on this machine' })).toBeNull(),
    );
  });

  test('Given the logs that did not open, then the page says what the system said; read by a command — systemd’s journal —, the page shows the command in place of the button', async () => {
    const bridge = stubDesktopBridge(
      desktopMachine({ logs: { command: null, notOpened: 'Failed to open path' } }),
    );
    openPage(RUNNER_PATH, localMeView);

    const logs = await row('Logs');
    expect(within(logs).getByRole('alert').textContent).toBe(
      'The logs did not open: Failed to open path',
    );

    act(() =>
      bridge.tell(
        desktopMachine({
          actions: [],
          logs: { command: 'journalctl --user -u tillerly-runner.service', notOpened: null },
        }),
      ),
    );
    expect(
      await within(logs).findByText('journalctl --user -u tillerly-runner.service'),
    ).toBeTruthy();
    expect(within(logs).getByText('Read them in a terminal:')).toBeTruthy();
    expect(within(logs).queryByRole('button', { name: 'Show the logs' })).toBeNull();
  });

  test('Given nothing running, when the page opens, then Pause is a plain button — no menu of one item — that pauses at once; paused, Resume does the same', async () => {
    const user = userEvent.setup();
    const answer = mineAnswers(myRunnerView(runnerView()));
    const chosen: unknown[] = [];
    server.use(
      http.put(apiUrl('/me/pause'), async ({ request }) => {
        chosen.push(await request.json());
        const paused = myRunnerView(runnerView(), true);
        answer(paused);
        return HttpResponse.json(paused);
      }),
    );
    stubDesktopBridge(desktopMachine());
    openPage(RUNNER_PATH, localMeView);

    await user.click(await screen.findByRole('button', { name: 'Pause' }));
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(chosen).toEqual([{ sessions: 'finish' }]);
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy();
  });

  test('Given a variable typed, when it is added, then its name and value are sent once; not confirmed, the dialog stays with what was typed; a name Tillerly sets itself, or one that changes how a command starts, cannot be sent, each saying why', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(desktopMachine());
    openPage(RUNNER_PATH, localMeView);

    await user.click(within(await row('Variables')).getByRole('button', { name: 'Add variable' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add a variable' });
    const name = within(dialog).getByLabelText('Name');
    const add = within(dialog).getByRole('button', { name: 'Add' });
    await user.type(within(dialog).getByLabelText('Value'), 'acme-sandbox');
    await user.type(name, 'PATH');
    expect(
      within(dialog).getByText('Tillerly sets this one itself: choose another name.'),
    ).toBeTruthy();
    expect(add).toHaveProperty('disabled', true);
    // A name refused for another reason says its own.
    await user.clear(name);
    await user.type(name, 'NODE_OPTIONS');
    expect(
      within(dialog).getByText(
        'It changes how each command of your sessions starts: choose another name.',
      ),
    ).toBeTruthy();
    expect(within(dialog).queryByText('Tillerly sets this one itself: choose another name.')).toBe(
      null,
    );
    expect(add).toHaveProperty('disabled', true);
    await user.clear(name);
    await user.type(name, 'GCP_PROJECT');
    bridge.done = false;
    await user.click(add);

    expect(await within(dialog).findByText('Nothing was changed.')).toBeTruthy();
    // The machine tells the variable as soon as it is written, before it answers: it is the one sent.
    act(() => bridge.tell(desktopMachine({ variables: ['GCP_PROJECT'] })));
    expect(within(dialog).queryByText('Already a variable: change it instead.')).toBeNull();
    act(() => bridge.tell(desktopMachine()));
    bridge.done = true;
    await user.click(add);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(bridge.asked.changes).toEqual([
      { kind: 'set_variable', name: 'GCP_PROJECT', value: 'acme-sandbox' },
      { kind: 'set_variable', name: 'GCP_PROJECT', value: 'acme-sandbox' },
    ]);
  });

  test('Given a variable, when it is given another value or removed, then the application is asked, by its name', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(desktopMachine());
    openPage(RUNNER_PATH, localMeView);
    const variables = await row('Variables');

    await user.click(within(variables).getByRole('button', { name: 'Change NPM_TOKEN' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change NPM_TOKEN' });
    expect(within(dialog).queryByLabelText('Name')).toBeNull();
    await user.type(within(dialog).getByLabelText('Value'), 'npm_123');
    await user.click(within(dialog).getByRole('button', { name: 'Change' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(within(variables).getByRole('button', { name: 'Remove NPM_TOKEN' }));

    expect(bridge.asked.changes).toEqual([
      { kind: 'set_variable', name: 'NPM_TOKEN', value: 'npm_123' },
      { kind: 'remove_variable', name: 'NPM_TOKEN' },
    ]);
  });

  test('Given the sandbox opened, when a folder is added or removed, then the application is asked its list’s change; a path not whole cannot be added, and one not confirmed stays typed', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(desktopMachine());
    openPage(RUNNER_PATH, localMeView);
    const sandbox = await row('Sandbox');
    await user.click(within(sandbox).getByRole('button', { name: /^1 folder they may write/ }));
    const kept = within(sandbox).getByRole('region', { name: 'Folders they never read' });
    const written = within(sandbox).getByRole('region', { name: 'Folders they may write' });

    await user.click(within(written).getByRole('button', { name: 'Remove /Users/dora/.cargo' }));
    const path = within(written).getByRole('textbox');
    await user.type(path, 'acme');
    expect(within(written).getByRole('button', { name: 'Add' })).toHaveProperty('disabled', true);
    await user.clear(path);
    await user.type(path, '~/.m2');
    bridge.done = false;
    await user.click(within(written).getByRole('button', { name: 'Add' }));
    expect(await within(written).findByText('Nothing was changed.')).toBeTruthy();
    expect(path).toHaveProperty('value', '~/.m2');
    bridge.done = true;
    await user.type(within(kept).getByRole('textbox'), '/opt/acme/secrets');
    await user.click(within(kept).getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(bridge.asked.changes).toEqual([
        { kind: 'remove_cache', path: '/Users/dora/.cargo' },
        { kind: 'add_cache', path: '~/.m2' },
        { kind: 'add_no_read', path: '/opt/acme/secrets' },
      ]),
    );
  });

  test('Given a notification muted and a confirmed command removed, then each is asked of the application at once; the mutes not read, no box can be changed', async () => {
    const user = userEvent.setup();
    const bridge = stubDesktopBridge(desktopMachine());
    openPage(RUNNER_PATH, localMeView);

    await user.click(
      within(await row('Notifications')).getByRole('checkbox', { name: 'Build failed' }),
    );
    await user.click(
      within(await row('Confirmed commands')).getByRole('button', {
        name: 'Remove docker compose up',
      }),
    );
    expect(bridge.asked.mutes).toEqual([{ kind: 'build_failed', muted: true }]);
    expect(bridge.asked.forgotten).toEqual(['line-1']);

    act(() =>
      bridge.tell(
        desktopMachine({
          mutes: { muted: null, problem: 'unreachable' },
          confirmed: [],
          asksAgain: true,
        }),
      ),
    );
    expect(await screen.findByText('Tillerly does not answer: trying again.')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Build failed' })).toHaveProperty('disabled', true);
    expect(screen.getByText(/^Tillerly set this machine up again/)).toBeTruthy();
  });

  test('Given another’s control plane and a pairing refused, then the page says why and what to do about it, with what a command said (D180)', async () => {
    const user = userEvent.setup();
    mineAnswers(myRunnerView(null));
    const bridge = stubDesktopBridge(
      desktopMachine({
        here: false,
        phase: 'not_paired',
        actions: ['pair', 'approve_again'],
        pairing: { notice: 'refused', code: null, otherMachine: null, reason: 'This code expired' },
        failure: { said: 'launchctl bootstrap failed', command: null },
      }),
    );
    openPage();

    expect(
      await screen.findByText('This machine could not be paired: This code expired.'),
    ).toBeTruthy();
    expect(screen.getByText('launchctl bootstrap failed')).toBeTruthy();
    // Its state says it, with what to press: never how a machine pairs by itself beside it.
    expect(screen.getByRole('heading', { name: 'Not paired' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pair this machine' })).toBeTruthy();
    expect(screen.queryByText(/open Tillerly Desktop and sign in/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(bridge.asked.actions).toEqual(['approve_again']);
  });
});

import { INTERNAL_ERROR } from '@tillerly/contracts/common/common.constants';
import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type {
  CredentialInputBody,
  CredentialSummary,
} from '@tillerly/contracts/credentials/credentials.types';
import type {
  HarnessUsageState,
  UpdateHarnessConfigurationBody,
  HarnessConfigurationView,
  HarnessGuidance,
  HarnessUsageView,
  HarnessView,
} from '@tillerly/contracts/harnesses/harnesses.types';
import type { RunnerAnswer, MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type {
  HarnessAuthMode,
  HarnessUsageWindow,
} from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { FAST_MS, REMOTE_MS } from '@/lib/query/cadences';
import { actorView } from '@/mocks/fixtures/delivery';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { CLAUDE_GUIDANCE, CODEX_GUIDANCE } from '@/mocks/fixtures/harness';
import { myRunnerView, runnerView } from '@/mocks/fixtures/runner';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { stubDesktopBridge } from '@/test/desktop-bridge';
import { renderPage, pageInTenant } from '@/test/render';
import { HarnessPage } from './HarnessPage';
import type { ActorView } from '@tillerly/contracts/actors/actors.types';
import type { CostTotals } from '@tillerly/contracts/runs/views/views.types';

// The Harness page, MSW typed by the contract and the real English bundle, a Runner's state given
// as the API says it: the rows with Claude Code in use, none selected, the list refused; Check now
// spinning while the API awaits the Runner's answer, a Runner that never answers, offline,
// connecting or none; a refusal by its code for every write, each said where its control is;
// another harness said in its own names. In the detail pane: the plan usage — its bars, near its
// limit, a failed poll or reading, an API key's, one not read yet, Refresh refused or awaited — and
// the cost.
type User = ReturnType<typeof userEvent.setup>;

const STALE = 'Could not refresh: what is shown may not be current.';

const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const BINARY =
  '/Users/you/.vscode/extensions/anthropic.claude-code-2.1.4-darwin-arm64/resources/native-binary/claude';

const READY = 'Ready: logged in as you@acme.com (max plan)';

// What differs between the configurations of the tests; the rest is Claude Code's, checked by the
// member's Runner three minutes ago.
interface ConfigurationFacts {
  authMode?: HarnessAuthMode;
  status?: HealthStatus;
  statusMessage?: string | null;
  binaryPath?: string | null;
  checkedAt?: string | null;
  checkedOn?: string | null;
  answer?: RunnerAnswer;
}

const configurationOf = ({
  authMode = 'account',
  status = 'ok',
  statusMessage = READY,
  binaryPath = null,
  checkedAt = minutesAgo(3),
  checkedOn = 'MacBook-Pro-Dora',
  answer = 'none',
}: ConfigurationFacts = {}): HarnessConfigurationView => ({
  binaryPath,
  resolvedBinaryPath: BINARY,
  authMode,
  defaultModelId: 'model-opus',
  status,
  statusMessage,
  version: '2.1.4 (Claude Code)',
  checkedAt,
  checkedOn,
  answer,
});

// Claude Code, in use unless the test says otherwise, with its three models — Opus the default,
// Haiku turned off.
const claude = (
  configuration: HarnessConfigurationView = configurationOf(),
  { selected = true, credential = null as CredentialSummary | null } = {},
): HarnessView => ({
  id: 'harness-claude',
  key: 'claude',
  name: 'Claude Code',
  description: 'Anthropic Claude Code CLI: the claude in PATH, or where its installer put it.',
  available: true,
  selected,
  configuration,
  models: [
    { id: 'model-opus', key: 'claude-opus-5-5', name: 'Claude Opus 5.5', enabled: true },
    { id: 'model-sonnet', key: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', enabled: true },
    {
      id: 'model-haiku',
      key: 'claude-haiku-4-5-20251001',
      name: 'Claude Haiku 4.5',
      enabled: false,
    },
  ],
  credential,
  guidance: CLAUDE_GUIDANCE,
});

// A harness the member never set anything of: the API answers its defaults.
const NEVER_SET: HarnessConfigurationView = {
  binaryPath: null,
  resolvedBinaryPath: null,
  authMode: 'account',
  defaultModelId: null,
  status: 'unknown',
  statusMessage: null,
  version: null,
  checkedAt: null,
  checkedOn: null,
  answer: 'none',
};

// Another harness: OpenAI Codex, not built yet unless the test says so.
const other = (
  id: string,
  name: string,
  guidance: HarnessGuidance,
  { available = false, selected = false } = {},
): HarnessView => ({
  id,
  key: id,
  name,
  description: `${name} CLI.`,
  available,
  selected,
  configuration: NEVER_SET,
  models: [],
  credential: null,
  guidance,
});

const CLAUDE = claude();
const CODEX = other('harness-codex', 'OpenAI Codex', CODEX_GUIDANCE);

const API_KEY: CredentialSummary = {
  id: 'cred-anthropic',
  label: 'Anthropic API key',
  username: null,
  hint: '••••7Qx4',
  expiresAt: '2027-03-31T23:59:59.999Z',
  expiry: { state: 'ok', daysLeft: 181 },
  status: 'unknown',
  statusMessage: null,
  validatedAt: null,
  updatedAt: '2026-09-12T09:15:00Z',
};

const WITH_API_KEY = claude(
  configurationOf({
    authMode: 'api_key',
    statusMessage: 'Ready: the sessions use the API key saved on the Harness page',
  }),
  { credential: API_KEY },
);

const WITHOUT_API_KEY = claude(
  configurationOf({
    authMode: 'api_key',
    status: 'error',
    statusMessage: 'No API key: add one, or switch to the account login',
  }),
);

const WINDOWS: HarnessUsageWindow[] = [
  { label: 'Current session', percent: 23, resets: 'Oct 1, 6pm (Europe/Rome)' },
  { label: 'Current week (all models)', percent: 92, resets: 'Oct 6, 9am (Europe/Rome)' },
  { label: 'Current week (Opus)', percent: 41, resets: null },
];

// What differs between the readings of the tests; the rest is a reading of two minutes ago.
interface UsageFacts {
  harnessId?: string;
  state?: HarnessUsageState;
  windows?: HarnessUsageWindow[];
  details?: string | null;
  message?: string | null;
  readAt?: string | null;
  answer?: RunnerAnswer;
}

const usageOf = ({
  harnessId = 'harness-claude',
  state = 'ok',
  windows = WINDOWS,
  details = 'Your usage comes from Claude Code sessions in the terminal and in VS Code, and from claude.ai.',
  message = null,
  readAt = minutesAgo(2),
  answer = 'none',
}: UsageFacts = {}): HarnessUsageView => ({
  harnessId,
  state,
  windows,
  details,
  message,
  readAt,
  answer,
});

const USAGE = usageOf();

const COSTS: CostTotals = {
  todayUsd: 1.5,
  last7DaysUsd: 12.25,
  last30DaysUsd: 40,
  totalUsd: 96.4,
  runsToday: 3,
  byActor: { planner: 6, resolver: 4.25, triage: 2, publisher: 0 },
};

const ACTORS: ActorView[] = [actorView('resolver', 3), actorView('triage')];

// The member's Runner is online unless a test says otherwise: Check and Refresh can ask it.
const serve = (
  harnesses: HarnessView[],
  usage: HarnessUsageView = USAGE,
  runner: MyRunnerView = myRunnerView(),
) => {
  server.use(
    get<HarnessView[]>('/harnesses', harnesses),
    get<HarnessUsageView>(`/harnesses/${usage.harnessId}/usage`, usage),
    get<CostTotals>('/runs/costs', COSTS),
    get<MyRunnerView>('/runners/mine', runner),
    get<ActorView[]>('/actors', ACTORS),
  );
};

const openPage = (harnesses: HarnessView[] = [CLAUDE, CODEX], usage?: HarnessUsageView) => {
  serve(harnesses, usage);
  return renderPage(<HarnessPage />, { route: '/settings/harness' });
};

// A row of the main pane, by its title.
const rowOf = (title: string): Promise<HTMLElement> => screen.findByRole('region', { name: title });

// The detail pane: on jsdom's narrow window, the sheet Details opens.
const DETAILS = { name: 'Plan usage and cost' };

const openDetails = async (user: User): Promise<HTMLElement> => {
  await user.click(await screen.findByRole('button', { name: 'Details' }));
  return screen.findByRole('dialog', DETAILS);
};

// A section of the detail pane, by its title.
const sectionOf = async (user: User, title: string): Promise<HTMLElement> =>
  within(await openDetails(user)).findByRole('region', { name: title });

// A model's row of the Models row.
const modelOf = (models: HTMLElement, name: string): HTMLElement => {
  const row = within(models).getByText(name).closest<HTMLElement>('li');
  if (row === null) {
    throw new Error(`No row for ${name}`);
  }
  return row;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// Whether a button is waiting for its request: it says it is busy, and keeps the focus (D230).
const busyOf = (button: HTMLElement): boolean => button.getAttribute('aria-busy') === 'true';

describe('HarnessPage: the rows', () => {
  test('Given Claude Code in use, when the page opens, then the harnesses with its readiness, its login, its models and the tickets worked at once are rows', async () => {
    openPage();

    const harness = await rowOf('Harness');
    const claudeChoice = within(harness).getByRole('radio', { name: /^Claude Code/ });
    expect(claudeChoice.getAttribute('aria-checked')).toBe('true');
    expect(within(harness).getByText('found on MacBook-Pro-Dora')).toBeTruthy();
    const codexChoice = within(harness).getByRole('radio', { name: /^OpenAI Codex/ });
    expect(codexChoice.hasAttribute('disabled')).toBe(true);
    expect(within(harness).getByText('Coming soon')).toBeTruthy();
    expect(within(harness).getByText(READY)).toBeTruthy();
    expect(within(harness).getByText(BINARY)).toBeTruthy();
    expect(within(harness).getByText('Version 2.1.4 (Claude Code)')).toBeTruthy();
    expect(within(harness).getByText('checked 3 minutes ago on MacBook-Pro-Dora')).toBeTruthy();

    const account = await rowOf('Account');
    expect(
      within(account)
        .getByRole('radio', { name: 'Claude account login' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(within(account).getByText('/login')).toBeTruthy();

    const models = await rowOf('Models');
    const opus = modelOf(models, 'Claude Opus 5.5');
    expect(within(opus).getByText('Default')).toBeTruthy();
    // The default is the model of every agent: it cannot be turned off.
    expect(
      within(opus).getByRole('switch', { name: 'Enable Claude Opus 5.5' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(
      within(modelOf(models, 'Claude Sonnet 5.5')).getByRole('button', {
        name: 'Make Claude Sonnet 5.5 the default',
      }),
    ).toBeTruthy();
    const haiku = modelOf(models, 'Claude Haiku 4.5');
    expect(
      within(haiku)
        .getByRole('switch', { name: 'Enable Claude Haiku 4.5' })
        .getAttribute('aria-checked'),
    ).toBe('false');
    expect(within(haiku).queryByRole('button')).toBeNull();

    const tickets = await rowOf('Tickets worked at once');
    expect(within(tickets).getByRole('group', { name: 'Tickets worked at once' })).toBeTruthy();
  });

  test('Given no harness selected, when the page opens, then only the harnesses are a row, none chosen, and choosing one selects it', async () => {
    const user = userEvent.setup();
    const selected: string[] = [];
    openPage([claude(configurationOf(), { selected: false }), CODEX]);
    server.use(
      http.post(apiUrl('/harnesses/:id/select'), ({ params }) => {
        selected.push(String(params.id));
        return HttpResponse.json(CLAUDE);
      }),
    );

    const harness = await rowOf('Harness');
    expect(
      within(harness)
        .getByRole('radio', { name: /^Claude Code/ })
        .getAttribute('aria-checked'),
    ).toBe('false');
    expect(screen.queryByRole('region', { name: 'Account' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Models' })).toBeNull();
    await user.click(within(harness).getByRole('radio', { name: /^Claude Code/ }));

    await waitFor(() => expect(selected).toEqual(['harness-claude']));
  });

  test('Given the API failing, when the page opens, then it says what failed under its title, and no harness is shown', async () => {
    serve([CLAUDE, CODEX]);
    server.use(http.get(apiUrl('/harnesses'), () => refusal(500, INTERNAL_ERROR)));

    renderPage(<HarnessPage />, { route: '/settings/harness' });

    expect((await screen.findAllByText('Internal error')).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Harness', level: 1 })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /^Claude Code/ })).toBeNull();
  });

  test('Given an available harness the API refuses, when it is chosen, then the refusal is said under the harnesses', async () => {
    const user = userEvent.setup();
    const gemini = other('harness-gemini', 'Gemini CLI', CODEX_GUIDANCE, { available: true });
    openPage([CLAUDE, CODEX, gemini]);
    server.use(
      http.post(apiUrl('/harnesses/harness-gemini/select'), () =>
        refusal(400, { code: 'HARNESS_NOT_AVAILABLE', message: 'Gemini CLI is not available yet' }),
      ),
    );
    const harness = await rowOf('Harness');

    await user.click(within(harness).getByRole('radio', { name: /^Gemini CLI/ }));

    expect(await within(harness).findByText('Gemini CLI is not available yet')).toBeTruthy();
  });

  test('Given a check the API refuses, when Check now is clicked, then the refusal is said under the facts of the check, and nothing is waited for', async () => {
    const user = userEvent.setup();
    openPage();
    const harness = await rowOf('Harness');
    server.use(
      http.post(apiUrl('/harnesses/harness-claude/check'), () =>
        refusal(409, {
          code: 'RUNNER_OFFLINE',
          message: 'Your machine is not connected: it can be asked once it is',
        }),
      ),
    );

    const check = within(harness).getByRole('button', { name: 'Check now' });
    await user.click(check);

    expect(
      await within(harness).findByText('Your machine is not connected: it can be asked once it is'),
    ).toBeTruthy();
    expect(busyOf(check)).toBe(false);
  });

  test("Given the member's Runner online, when Check now is clicked, then it spins while the API awaits the Runner's answer, the page reading the harness every 2 s, and stops once the report arrives, which then shows its machine", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    openPage();
    const harness = await rowOf('Harness');
    let reads = 0;
    server.use(
      http.post(
        apiUrl('/harnesses/harness-claude/check'),
        () => new HttpResponse(null, { status: 202 }),
      ),
      http.get(apiUrl('/harnesses'), () => {
        reads += 1;
        return HttpResponse.json(
          reads < 3
            ? [claude(configurationOf({ answer: 'waiting' })), CODEX]
            : [
                claude(configurationOf({ checkedAt: minutesAgo(0), checkedOn: 'Mac-Studio' })),
                CODEX,
              ],
        );
      }),
    );

    const check = within(harness).getByRole('button', { name: 'Check now' });
    await user.click(check);
    await vi.advanceTimersByTimeAsync(FAST_MS);
    const spinning = busyOf(check);
    await vi.advanceTimersByTimeAsync(FAST_MS);

    expect(spinning).toBe(true);
    expect(await within(harness).findByText(/^checked .* on Mac-Studio$/)).toBeTruthy();
    expect(within(harness).getByText('found on Mac-Studio')).toBeTruthy();
    expect(busyOf(check)).toBe(false);
    const settled = reads;
    await vi.advanceTimersByTimeAsync(3 * FAST_MS);
    expect(reads).toBe(settled);
  });

  test("Given the API awaiting the Runner's answer to a change of the harness (a reload, a save), when the page opens, then Check spins from the start, until the API stops waiting", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let reads = 0;
    serve([CLAUDE, CODEX]);
    server.use(
      http.get(apiUrl('/harnesses'), () => {
        reads += 1;
        return HttpResponse.json(
          reads < 2 ? [claude(configurationOf({ answer: 'waiting' })), CODEX] : [CLAUDE, CODEX],
        );
      }),
    );
    renderPage(<HarnessPage />, { route: '/settings/harness' });
    const harness = await rowOf('Harness');
    const check = within(harness).getByRole('button', { name: /Check now/ });

    const spinning = busyOf(check);
    await vi.advanceTimersByTimeAsync(FAST_MS);

    expect(spinning).toBe(true);
    await waitFor(() => expect(busyOf(check)).toBe(false));
  });

  test('Given a Runner that never answers, when the API stops waiting for it, then the page says it did not answer and stops reading every 2 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    openPage();
    const harness = await rowOf('Harness');
    let reads = 0;
    server.use(
      http.post(
        apiUrl('/harnesses/harness-claude/check'),
        () => new HttpResponse(null, { status: 202 }),
      ),
      http.get(apiUrl('/harnesses'), () => {
        reads += 1;
        return HttpResponse.json([
          claude(configurationOf({ answer: reads < 3 ? 'waiting' : 'silent' })),
          CODEX,
        ]);
      }),
    );

    const check = within(harness).getByRole('button', { name: 'Check now' });
    await user.click(check);
    await vi.advanceTimersByTimeAsync(2 * FAST_MS);

    expect(
      await within(harness).findByText('Your machine did not answer: try again.'),
    ).toBeTruthy();
    expect(busyOf(check)).toBe(false);
    const settled = reads;
    await vi.advanceTimersByTimeAsync(3 * FAST_MS);
    expect(reads).toBe(settled);
  });

  test('Given a Runner offline, when the page opens, then Check now and Refresh cannot be clicked, and each says why; the last check is shown with its machine', async () => {
    const user = userEvent.setup();
    serve([CLAUDE, CODEX], USAGE, myRunnerView(runnerView({ online: false, state: 'offline' })));
    renderPage(<HarnessPage />, { route: '/settings/harness' });
    const harness = await rowOf('Harness');
    const offline = 'Your machine is not connected: open Tillerly Desktop on it to ask it.';

    expect(await within(harness).findByText(offline)).toBeTruthy();
    expect(
      within(harness).getByRole('button', { name: 'Check now' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(within(harness).getByText('checked 3 minutes ago on MacBook-Pro-Dora')).toBeTruthy();
    const usage = await sectionOf(user, 'Plan usage');
    expect(await within(usage).findByText(offline)).toBeTruthy();
    expect(
      (await within(usage).findByRole('button', { name: 'Refresh' })).hasAttribute('disabled'),
    ).toBe(true);
  });

  test('Given Tillerly Desktop with its machine not connected, when the page opens, then Check now says Tillerly gets the machine ready by itself, never to open Tillerly Desktop', async () => {
    stubDesktopBridge(desktopMachine());
    serve([CLAUDE, CODEX], USAGE, myRunnerView(runnerView({ online: false, state: 'offline' })));
    renderPage(<HarnessPage />, { route: '/settings/harness' });
    const harness = await rowOf('Harness');

    expect(
      await within(harness).findByText(
        'This machine is not ready yet: Tillerly gets it ready by itself, then asks it.',
      ),
    ).toBeTruthy();
    expect(within(harness).queryByText(/open Tillerly Desktop/)).toBeNull();
  });

  test('Given a Runner paired and not connected yet, when the page opens, then Check now says it can be asked once online', async () => {
    serve(
      [CLAUDE, CODEX],
      USAGE,
      myRunnerView(runnerView({ online: false, state: 'connecting', lastSeenAt: null })),
    );
    renderPage(<HarnessPage />, { route: '/settings/harness' });

    expect(
      await within(await rowOf('Harness')).findByText(
        'Your machine is connecting: it can be asked once it is online.',
      ),
    ).toBeTruthy();
  });

  test('Given no Runner paired, when the page opens, then Check now says where to pair one, with a link to Settings › This machine', async () => {
    serve([CLAUDE, CODEX], USAGE, myRunnerView(null));
    renderPage(<HarnessPage />, { route: '/settings/harness' });

    const link = await within(await rowOf('Harness')).findByRole('link', {
      name: 'Settings › This machine',
    });
    expect(link.getAttribute('href')).toBe(pageInTenant('/settings/runner'));
  });

  test("Given the member's Runner not read yet, or its read failing, when the page opens, then Check now is offered with no note: the API decides", async () => {
    serve([CLAUDE, CODEX]);
    server.use(http.get(apiUrl('/runners/mine'), () => refusal(500, INTERNAL_ERROR)));
    renderPage(<HarnessPage />, { route: '/settings/harness' });
    const harness = await rowOf('Harness');

    expect(
      within(harness).getByRole('button', { name: 'Check now' }).hasAttribute('disabled'),
    ).toBe(false);
    expect(within(harness).getByRole('status').textContent).toBe('');
  });

  test('Given a model made the default the API refuses, when Make default is clicked, then only its id is sent, and the refusal is said in its row', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    const models = await rowOf('Models');
    server.use(
      http.patch(apiUrl('/harnesses/harness-claude/configuration'), async ({ request }) => {
        sent = await request.json();
        return refusal(400, {
          code: 'DEFAULT_MODEL_NOT_OF_HARNESS',
          message: 'The default model must be one of this harness',
        });
      }),
    );

    await user.click(
      within(models).getByRole('button', { name: 'Make Claude Sonnet 5.5 the default' }),
    );

    expect(
      await within(modelOf(models, 'Claude Sonnet 5.5')).findByText(
        'The default model must be one of this harness',
      ),
    ).toBeTruthy();
    expect(sent).toEqual({
      defaultModelId: 'model-sonnet',
    } satisfies UpdateHarnessConfigurationBody);
  });

  test('Given a default model being saved, when the CLI location is open, then its Save does not wait: each control owns its write', async () => {
    const user = userEvent.setup();
    stubDesktopBridge(desktopMachine());
    let asked = false;
    let answer: () => void = () => undefined;
    openPage();
    const harness = await rowOf('Harness');
    const models = await rowOf('Models');
    server.use(
      http.patch(apiUrl('/harnesses/harness-claude/configuration'), async () => {
        asked = true;
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json(CLAUDE);
      }),
    );
    await user.click(within(harness).getByRole('button', { name: 'CLI location' }));

    await user.click(
      within(models).getByRole('button', { name: 'Make Claude Sonnet 5.5 the default' }),
    );

    await expect.poll(() => asked).toBe(true);
    expect(
      (within(harness).getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled,
    ).toBe(false);
    answer();
  });

  test('Given the account login, when the API key is chosen, then only the mode is sent', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    const account = await rowOf('Account');
    server.use(
      http.patch(apiUrl('/harnesses/harness-claude/configuration'), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(WITHOUT_API_KEY);
      }),
    );

    await user.click(within(account).getByRole('radio', { name: 'Anthropic API key' }));

    await expect
      .poll(() => sent)
      .toEqual({ authMode: 'api_key' } satisfies UpdateHarnessConfigurationBody);
  });

  test('Given Tillerly Desktop, when a path is typed and saved, then the application is asked to set it, and the harness is checked again once it did; emptied, to look it up; a relative one says why it is not taken (D206)', async () => {
    const user = userEvent.setup();
    const machine = (path: string | null) =>
      desktopMachine({
        settings: {
          harnessPaths: path === null ? {} : { claude: path },
          caches: [],
          noRead: [],
          linkAllow: [],
        },
      });
    const bridge = stubDesktopBridge(machine('/opt/bin/claude'));
    let checked = 0;
    server.use(
      http.post(apiUrl('/harnesses/harness-claude/check'), () => {
        checked += 1;
        return new HttpResponse(null, { status: 202 });
      }),
    );
    openPage();
    const harness = await rowOf('Harness');
    await user.click(within(harness).getByRole('button', { name: 'CLI location' }));
    const path = within(harness).getByLabelText('Path to the CLI');
    expect(path).toHaveProperty('value', '/opt/bin/claude');

    await user.clear(path);
    bridge.done = false;
    await user.click(within(harness).getByRole('button', { name: 'Save' }));
    expect(await within(harness).findByText('The path was not changed.')).toBeTruthy();
    expect(checked).toBe(0);
    await user.type(path, 'claude');
    expect(within(harness).getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
    expect(
      within(harness).getByText(
        'Write the whole path of the CLI: from /, or from your home as ~/.',
      ),
    ).toBeTruthy();
    expect(path.getAttribute('aria-invalid')).toBe('true');
    await user.clear(path);
    await user.type(path, '~/bin/claude');
    bridge.done = true;
    await user.click(within(harness).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(checked).toBe(1));
    expect(bridge.asked.changes).toEqual([
      { kind: 'unset_harness_path', harness: 'claude' },
      { kind: 'set_harness_path', harness: 'claude', path: '~/bin/claude' },
    ]);
  });

  test('Given a browser, when the CLI location is open, then it says the path is set in Tillerly Desktop on the machine', async () => {
    const user = userEvent.setup();
    openPage();
    const harness = await rowOf('Harness');

    await user.click(within(harness).getByRole('button', { name: 'CLI location' }));

    expect(
      within(harness).getByText('Open Tillerly Desktop on your machine to set it.'),
    ).toBeTruthy();
    expect(within(harness).queryByLabelText('Path to the CLI')).toBeNull();
  });

  test('Given the API key mode with no key, when a key is saved, then the body is the bearer one, and a refusal is said beside the form', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage([WITHOUT_API_KEY, CODEX]);
    const account = await rowOf('Account');
    server.use(
      http.put(apiUrl('/harnesses/harness-claude/credential'), async ({ request }) => {
        sent = await request.json();
        return refusal(400, { code: 'TOKEN_REQUIRED', message: 'The token is required' });
      }),
    );

    expect(
      within(account).getByText(
        'The key is passed to each session as ANTHROPIC_API_KEY. Create it at console.anthropic.com → API keys.',
      ),
    ).toBeTruthy();
    // An API key has no expiry the member knows: the form asks none.
    expect(within(account).queryByLabelText('Expires on')).toBeNull();
    await user.type(within(account).getByLabelText('API key'), 'sk-ant-api03-7Qx4');
    await user.click(within(account).getByRole('button', { name: 'Save and test' }));

    expect(await within(account).findByText('The token is required')).toBeTruthy();
    expect(sent).toEqual({
      label: 'Anthropic API key',
      token: 'sk-ant-api03-7Qx4',
      expiresAt: null,
    } satisfies CredentialInputBody);
    expect(within(account).queryByText('/login')).toBeNull();
  });

  test('Given another harness in use, when the page opens, then its login, its key and its usage are said in its own names, none of Claude', async () => {
    const user = userEvent.setup();
    const codex = other('harness-codex', 'OpenAI Codex', CODEX_GUIDANCE, {
      available: true,
      selected: true,
    });
    serve(
      [claude(configurationOf(), { selected: false }), codex],
      usageOf({
        harnessId: 'harness-codex',
        state: 'unsupported',
        windows: [],
        details: null,
        message: 'OpenAI Codex does not tell the usage of its plan.',
      }),
    );
    renderPage(<HarnessPage />, { route: '/settings/harness' });

    const account = await rowOf('Account');
    expect(
      within(account)
        .getByRole('radio', { name: 'ChatGPT account login' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    expect(within(account).getByRole('radio', { name: 'OpenAI API key' })).toBeTruthy();
    expect(within(account).getByText('codex login')).toBeTruthy();
    expect(within(account).queryByText(/Claude|Anthropic/)).toBeNull();
    const usage = await sectionOf(user, 'Plan usage');
    expect(within(usage).getByText('From /status of OpenAI Codex')).toBeTruthy();
  });

  test('Given a stored API key, when it is removed, then the dialog names it first, and a refusal is said under it', async () => {
    const user = userEvent.setup();
    openPage([WITH_API_KEY, CODEX]);
    const account = await rowOf('Account');
    server.use(
      http.delete(apiUrl('/harnesses/harness-claude/credential'), () =>
        refusal(404, { code: 'HARNESS_NOT_FOUND', message: 'Harness harness-claude not found' }),
      ),
    );

    expect(within(account).getByText('••••7Qx4')).toBeTruthy();
    expect(within(account).queryByRole('button', { name: 'Change expiry date' })).toBeNull();
    await user.click(within(account).getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Remove Anthropic API key?')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));

    expect(await within(account).findByText('Harness harness-claude not found')).toBeTruthy();
  });

  test('Given a model, when it is turned off, then only enabled is sent, and a refusal is said in its row only', async () => {
    const user = userEvent.setup();
    let sent: unknown;
    openPage();
    const models = await rowOf('Models');
    server.use(
      http.patch(apiUrl('/models/model-sonnet'), async ({ request }) => {
        sent = await request.json();
        return refusal(404, { code: 'MODEL_NOT_FOUND', message: 'Model model-sonnet not found' });
      }),
    );

    await user.click(within(models).getByRole('switch', { name: 'Enable Claude Sonnet 5.5' }));

    expect(
      await within(modelOf(models, 'Claude Sonnet 5.5')).findByText('Model model-sonnet not found'),
    ).toBeTruthy();
    expect(
      within(modelOf(models, 'Claude Haiku 4.5')).queryByText('Model model-sonnet not found'),
    ).toBeNull();
    expect(sent).toEqual({ enabled: false });
  });
});

describe('HarnessPage: the plan usage and the cost, in the detail pane', () => {
  test('Given a reading of the limits, when the detail opens, then a bar per limit with when it resets, when it was read, and Refresh', async () => {
    const user = userEvent.setup();
    openPage();

    const usage = await sectionOf(user, 'Plan usage');

    expect(await within(usage).findByText('23% used')).toBeTruthy();
    expect(within(usage).getByText('Resets Oct 1, 6pm (Europe/Rome)')).toBeTruthy();
    expect(within(usage).getByText('From /usage of Claude Code')).toBeTruthy();
    expect(within(usage).getByText('Read 2 minutes ago')).toBeTruthy();
    expect(within(usage).getByRole('button', { name: 'Refresh' })).toBeTruthy();
    expect(
      within(usage).getByText(
        'The agents use the same limits as everything you do with this account.',
      ),
    ).toBeTruthy();
  });

  test('Given a limit from the share the Overview warns at, when its bar is drawn, then it is in the destructive colour, and the others are not', async () => {
    const user = userEvent.setup();
    openPage();

    const usage = await sectionOf(user, 'Plan usage');
    const near = await within(usage).findByRole('progressbar', {
      name: 'Current week (all models): 92% used',
    });

    expect(near.className).toContain('bg-destructive');
    expect(
      within(usage).getByRole('progressbar', { name: 'Current session: 23% used' }).className,
    ).not.toContain('bg-destructive');
  });

  test('Given the plan usage on screen, when its next reading fails, then the bars stay with one line saying they may not be current', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    openPage();
    const usage = await sectionOf(user, 'Plan usage');
    expect(await within(usage).findByText('23% used')).toBeTruthy();

    server.use(
      http.get(apiUrl('/harnesses/harness-claude/usage'), () => refusal(500, INTERNAL_ERROR)),
    );
    await vi.advanceTimersByTimeAsync(REMOTE_MS);

    expect(await within(usage).findByText(STALE)).toBeTruthy();
    expect(within(usage).getByText('23% used')).toBeTruthy();
  });

  test('Given a reading that failed, when the detail shows it, then it says why, keeps the limits read before, and offers Refresh', async () => {
    const user = userEvent.setup();
    openPage(
      undefined,
      usageOf({
        state: 'error',
        message: 'Claude Code could not read the usage: Error: not logged in',
      }),
    );

    const usage = await sectionOf(user, 'Plan usage');

    expect(await within(usage).findByText('Could not read the usage')).toBeTruthy();
    expect(
      within(usage).getByText('Claude Code could not read the usage: Error: not logged in'),
    ).toBeTruthy();
    expect(within(usage).getByText('23% used')).toBeTruthy();
    expect(within(usage).getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  test('Given an API key, when the plan usage shows, then it says why there is no plan, without Refresh, and never that the agents share its limits', async () => {
    const user = userEvent.setup();
    openPage(
      [WITH_API_KEY, CODEX],
      usageOf({
        state: 'api_key',
        windows: [],
        details: null,
        message: 'The API key is billed per token: it has no plan limits.',
        readAt: null,
      }),
    );

    const usage = await sectionOf(user, 'Plan usage');

    expect(
      await within(usage).findByText('The API key is billed per token: it has no plan limits.'),
    ).toBeTruthy();
    expect(within(usage).queryByText('Could not read the usage')).toBeNull();
    expect(within(usage).queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(
      within(usage).queryByText(
        'The agents use the same limits as everything you do with this account.',
      ),
    ).toBeNull();
  });

  test('Given a usage the Runner has not read yet, when the detail shows it, then it says when it will be, and offers Refresh', async () => {
    const user = userEvent.setup();
    openPage(
      [CLAUDE, CODEX],
      usageOf({ state: 'unread', windows: [], details: null, readAt: null }),
    );

    const usage = await sectionOf(user, 'Plan usage');

    expect(
      await within(usage).findByText(
        'Not read yet: your machine reads it when it connects, and every 5 minutes.',
      ),
    ).toBeTruthy();
    expect(within(usage).getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  test('Given a refresh the API refuses, when Refresh is clicked, then the refusal is said in the plan usage', async () => {
    const user = userEvent.setup();
    openPage();
    server.use(
      http.post(apiUrl('/harnesses/harness-claude/usage/refresh'), () =>
        refusal(404, { code: 'HARNESS_NOT_FOUND', message: 'Harness harness-claude not found' }),
      ),
    );
    const usage = await sectionOf(user, 'Plan usage');

    await user.click(await within(usage).findByRole('button', { name: 'Refresh' }));

    expect(await within(usage).findByText('Harness harness-claude not found')).toBeTruthy();
  });

  test("Given the member's Runner online, when Refresh is clicked, then it spins while the API awaits the Runner's reading, then shows it and stops reading every 2 s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    openPage();
    const usage = await sectionOf(user, 'Plan usage');
    const refresh = await within(usage).findByRole('button', { name: 'Refresh' });
    let reads = 0;
    server.use(
      http.post(
        apiUrl('/harnesses/harness-claude/usage/refresh'),
        () => new HttpResponse(null, { status: 202 }),
      ),
      http.get(apiUrl('/harnesses/harness-claude/usage'), () => {
        reads += 1;
        return HttpResponse.json(
          reads < 3
            ? usageOf({ answer: 'waiting' })
            : usageOf({
                windows: [{ label: 'Current session', percent: 64, resets: null }],
                readAt: minutesAgo(0),
              }),
        );
      }),
    );

    await user.click(refresh);
    await vi.advanceTimersByTimeAsync(FAST_MS);
    const spinning = busyOf(refresh);
    await vi.advanceTimersByTimeAsync(FAST_MS);

    expect(spinning).toBe(true);
    expect(await within(usage).findByText('64% used')).toBeTruthy();
    expect(busyOf(refresh)).toBe(false);
    const settled = reads;
    await vi.advanceTimersByTimeAsync(3 * FAST_MS);
    expect(reads).toBe(settled);
  });

  test('Given the sessions that ran, when the detail opens, then the cost of today with its sessions, the last 7 and 30 days, a bar per agent and the total since the start', async () => {
    const user = userEvent.setup();
    openPage();

    const cost = await sectionOf(user, 'Cost');

    await within(cost).findByText('3 sessions');
    expect(within(cost).getByText('Last 30 days')).toBeTruthy();
    expect(within(cost).getByRole('progressbar', { name: 'Planner: $6.00' })).toBeTruthy();
    expect(within(cost).getByRole('progressbar', { name: 'Resolvers: $4.25' })).toBeTruthy();
    expect(within(cost).getByRole('progressbar', { name: 'Publisher: $0.00' })).toBeTruthy();
    expect(within(cost).getByText(/\$96[.,]40 since the start\./)).toBeTruthy();
  });
});

import type {
  AnswerPermissionRequestBody,
  PermissionRequestView,
} from '@tillerly/contracts/permission-requests/permission-requests.types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { LIVE_MS } from '@/lib/query/cadences';
import { apiUrl, refusal } from '@/mocks/handlers';
import { permissionRequestView } from '@/mocks/fixtures/permission-requests';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { SidebarProvider } from '@tillerly/ui/atoms/sidebar';
import { Toaster } from '@tillerly/ui/atoms/sonner';
import { TooltipProvider } from '@tillerly/ui/atoms/tooltip';
import { PermissionRequestDialog } from './components/PermissionRequestDialog';
import { PermissionRequestsLine } from './components/PermissionRequestsLine';
import { PermissionRequestsProvider } from './components/PermissionRequestsProvider';
import { ARMED_AFTER_MS } from './use-armed';

// Proves the Permission request dialog in the frame (D154): a command shown whole with the
// warning and the machine's confirmation, a tool whose Always is not offered, Later and the
// sidebar's line bringing requests back, a new request reopening it, a request answered
// elsewhere, an answer refused as already given, and nothing shown when nothing waits.
const COMMAND = permissionRequestView({
  id: 'request-1',
  kind: 'command',
  target: 'gcloud auth print-access-token --project acme',
});
const TOOL = permissionRequestView({
  id: 'request-2',
  kind: 'tool',
  target: 'mcp__claude_ai_Datadog__search_logs',
  detail: '{"query":"service:checkout"}',
  actorType: 'planner',
  slotName: 'Planner',
  ticketKeys: [],
  alwaysOffered: false,
});

// The frame's part of the Permission requests: the line in the sidebar, the dialog, the toasts.
const Frame = () => (
  <TooltipProvider>
    <PermissionRequestsProvider>
      <SidebarProvider>
        <PermissionRequestsLine />
      </SidebarProvider>
      <PermissionRequestDialog />
      <Toaster />
    </PermissionRequestsProvider>
  </TooltipProvider>
);

// The API answers the pending requests given — changed by `waiting.now` —, and keeps every answer.
const answering = (initial: readonly PermissionRequestView[]) => {
  const waiting = { now: initial };
  const sent: { id: string; body: AnswerPermissionRequestBody }[] = [];
  server.use(
    http.get(apiUrl('/permission-requests'), () => HttpResponse.json(waiting.now)),
    http.post(apiUrl('/permission-requests/:id/answer'), async ({ params, request }) => {
      const id = String(params.id);
      sent.push({ id, body: (await request.json()) as AnswerPermissionRequestBody });
      waiting.now = waiting.now.filter((asked) => asked.id !== id);
      return HttpResponse.json(COMMAND);
    }),
  );
  return { waiting, sent };
};

const dialog = () => screen.findByRole('alertdialog', { name: 'A session asks for permission' });

// The answers come on once the request has been shown a moment (useArmed).
const enabled = (name: string) =>
  waitFor(() => expect(screen.getByRole('button', { name })).toHaveProperty('disabled', false), {
    timeout: ARMED_AFTER_MS * 3,
  });

afterEach(() => {
  vi.useRealTimers();
});

describe('The Permission request dialog (D154)', () => {
  test('Given a resolver’s command waiting, when the frame renders, then the dialog says the session, the command whole, the warning and the machine’s confirmation, its answers off a moment; Always answers it, and the toast says to confirm on the machine', async () => {
    const api = answering([COMMAND]);
    renderPage(<Frame />);

    const shown = await dialog();
    expect(within(shown).getByText('Resolver 2 · ACME-412 · asked 3 minutes ago')).toBeTruthy();
    expect(within(shown).getByText('gcloud auth print-access-token --project acme')).toBeTruthy();
    expect(
      within(shown).getByText(
        'Outside the sandbox this command reaches every file and every host of your machine.',
      ),
    ).toBeTruthy();
    expect(
      within(shown).getByText(
        'Always adds a rule to your Policy: the Resolver runs exactly this command.',
      ),
    ).toBeTruthy();
    expect(within(shown).getByRole('button', { name: 'Always' })).toHaveProperty('disabled', true);

    await enabled('Always');
    await userEvent.click(screen.getByRole('button', { name: 'Always' }));

    expect(await screen.findByText('Allowed always: the rule is in your Policy.')).toBeTruthy();
    expect(screen.getByText('Confirm it on your machine, where Tillerly asks.')).toBeTruthy();
    expect(api.sent).toEqual([{ id: 'request-1', body: { answer: 'always' } }]);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  test('Given the last request waiting, when its answer takes the dialog away before the answer is read — the requests read again first —, then the toast is said all the same', async () => {
    const api = answering([COMMAND]);
    let answer = (): void => undefined;
    const held = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.post(apiUrl('/permission-requests/:id/answer'), async () => {
        api.waiting.now = [];
        await held;
        return HttpResponse.json(COMMAND);
      }),
    );
    const { client } = renderPage(<Frame />);
    await dialog();
    await enabled('Once');
    await userEvent.click(screen.getByRole('button', { name: 'Once' }));

    await client.refetchQueries();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    answer();

    expect(await screen.findByText(/^Allowed once/)).toBeTruthy();
  });

  test('Given a tool whose Always is not offered, when it is shown, then its arguments are there, Always is absent with why, and no warning of the sandbox', async () => {
    answering([TOOL]);
    renderPage(<Frame />);

    const shown = await dialog();
    expect(within(shown).getByText('{"query":"service:checkout"}')).toBeTruthy();
    expect(
      within(shown).getByText(
        'Your Policy cannot keep this one: allow it once or for this session.',
      ),
    ).toBeTruthy();
    expect(within(shown).queryByRole('button', { name: 'Always' })).toBeNull();
    expect(within(shown).getByRole('button', { name: 'This session' })).toBeTruthy();
    expect(within(shown).queryByText(/Outside the sandbox/)).toBeNull();
  });

  test('Given two requests waiting, when Later is chosen, then the dialog closes, and the sidebar’s line brings both back, the oldest first', async () => {
    answering([COMMAND, TOOL]);
    renderPage(<Frame />);

    const shown = await dialog();
    expect(within(shown).getByText('1 of 2')).toBeTruthy();
    await userEvent.click(within(shown).getByRole('button', { name: 'Later' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    await userEvent.click(
      screen.getByRole('button', { name: '2 Permission requests wait for you: answer them' }),
    );

    expect(within(await dialog()).getByText(COMMAND.target)).toBeTruthy();
  });

  test('Given a request put aside by Later, when a new one is asked, then the dialog opens again on the new one alone', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = answering([COMMAND]);
    renderPage(<Frame />);
    await userEvent.click(within(await dialog()).getByRole('button', { name: 'Later' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    api.waiting.now = [COMMAND, TOOL];
    await vi.advanceTimersByTimeAsync(LIVE_MS);

    const shown = await dialog();
    expect(within(shown).getByText(TOOL.target)).toBeTruthy();
    expect(within(shown).queryByText('1 of 2')).toBeNull();
  });

  test('Given the request shown answered elsewhere, when the next read comes, then the next one takes its place', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = answering([COMMAND, TOOL]);
    renderPage(<Frame />);
    expect(within(await dialog()).getByText(COMMAND.target)).toBeTruthy();

    api.waiting.now = [TOOL];
    await vi.advanceTimersByTimeAsync(LIVE_MS);

    await waitFor(() => expect(screen.getByText(TOOL.target)).toBeTruthy());
    expect(screen.queryByText('1 of 2')).toBeNull();
  });

  test('Given an answer refused because it was answered already, when it comes back, then the toast says so and what waits is read again', async () => {
    const api = answering([COMMAND]);
    server.use(
      http.post(apiUrl('/permission-requests/:id/answer'), () => {
        api.waiting.now = [];
        return refusal(409, {
          code: 'PERMISSION_REQUEST_ANSWERED',
          message:
            'This Permission request was answered already, here or on another page (request-1)',
        });
      }),
    );
    renderPage(<Frame />);
    await dialog();

    await enabled('Once');
    await userEvent.click(screen.getByRole('button', { name: 'Once' }));

    expect(
      await screen.findByText(
        'This Permission request was answered already, here or on another page (request-1)',
      ),
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  test('Given nothing waiting, when the frame renders, then neither the dialog nor the line is shown', async () => {
    answering([]);
    renderPage(<Frame />);

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.queryByRole('button', { name: /Permission request/ })).toBeNull();
  });
});

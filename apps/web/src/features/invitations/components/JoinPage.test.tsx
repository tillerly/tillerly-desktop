import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import { apiUrl, get, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { meView } from '@/mocks/fixtures/members';
import { JoinPage } from './JoinPage';

// JoinPage, the page an invitation's link opens (/join), driven against the API's answers mocked:
// for a person signed in — what it offers, nothing written until Join, a second link, a refusal —,
// before signing in — a password chosen, a sign-in asked, a link no longer open or without its
// token —, and on the hosted dashboard, the link handed to the application (D180).

// The hosted build, outside the application (D180), as a test turns it on: every other test
// runs in development's build, where the page keeps its forms.
// Where the page runs, as a test sets it: a browser, unless Tillerly Desktop's window.
const hosting = vi.hoisted(() => ({ handsOff: false, client: 'browser' as 'browser' | 'desktop' }));
vi.mock('@/lib/desktop/desktop', async (original) => {
  const actual = await original<typeof import('@/lib/desktop/desktop')>();
  return {
    outsideLinkOf: actual.outsideLinkOf,
    handsOff: () => hosting.handsOff,
    clientOf: () => hosting.client,
  };
});
import type { InvitationOfferView } from '@tillerly/contracts/invitations/invitations.types';

// What Ezra's link offers: into Acme as a member, and its team Payments — or into no team; to an email
// with an account, or with none.
const offer = (hasAccount = true, team: string | null = 'Payments'): InvitationOfferView => ({
  organizationName: 'Acme',
  organizationRole: 'member',
  teamName: team,
  teamRole: team === null ? null : 'member',
  email: 'ezra@acme.com',
  hasAccount,
});

const offering = (body: InvitationOfferView) =>
  http.post(apiUrl('/invitations/lookup'), () => HttpResponse.json(body));

const signedOut = () =>
  http.get(apiUrl('/me'), () =>
    refusal(401, { code: 'NOT_SIGNED_IN', message: 'Sign in to use the service.' }),
  );

describe('The page an invitation opens (/join), for a person signed in', () => {
  test('Given a link with its token, when the page opens, then it says what the invitation offers, writes nothing until Join, and then says where the person is now', async () => {
    const user = userEvent.setup();
    let accepted: unknown = null;
    server.use(
      offering(offer()),
      http.post(apiUrl('/invitations/accept'), async ({ request }) => {
        accepted = await request.json();
        return HttpResponse.json({ organizationId: 'org-acme', teamId: 'team-dev' });
      }),
      get('/me', meView()),
    );
    const { router } = renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    expect(await screen.findByRole('heading', { name: 'Join Acme' })).toBeTruthy();
    expect(
      screen.getByText('ezra@acme.com is invited as Member, and into the team Payments as Member.'),
    ).toBeTruthy();
    expect(accepted).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Join' }));

    expect(await screen.findByText('You joined Acme.')).toBeTruthy();
    expect(accepted).toEqual({ token: 'tok-ezra' });
    expect(screen.getByRole('link', { name: 'Open the dashboard' }).getAttribute('href')).toBe('/');
    // The token leaves the address bar and the history once used.
    expect(router.state.location.hash).toBe('');
  });

  test('Given a person who joined, when who they are now is not read yet, then the page waits for it rather than name what they were', async () => {
    const user = userEvent.setup();
    let joined = false;
    server.use(
      offering(offer()),
      http.post(apiUrl('/invitations/accept'), () => {
        joined = true;
        return HttpResponse.json({ organizationId: 'org-acme', teamId: null });
      }),
      http.get(apiUrl('/me'), () =>
        joined ? new Promise<never>(() => {}) : HttpResponse.json(meView({ member: false })),
      ),
    );
    renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    await user.click(await screen.findByRole('button', { name: 'Join' }));

    expect(await screen.findByText('Loading…')).toBeTruthy();
    expect(screen.queryByText(/You joined/)).toBeNull();
  });

  test('Given a second link opened in the same tab, when its token is in the address, then it is read and asks to join again: one link joins nothing of another', async () => {
    const user = userEvent.setup();
    const accepted: unknown[] = [];
    server.use(
      offering(offer()),
      get('/me', meView({ member: false })),
      http.post(apiUrl('/invitations/accept'), async ({ request }) => {
        accepted.push(await request.json());
        return refusal(400, {
          code: 'INVITATION_NOT_OPEN',
          message: 'This invitation was accepted, revoked or has expired: ask for a new one.',
        });
      }),
    );
    const { router } = renderPage(<JoinPage />, { route: '/join#tok-old' });
    await user.click(await screen.findByRole('button', { name: 'Join' }));
    await screen.findByText(/This invitation was accepted/);

    await router.navigate('/join#tok-new');

    await waitFor(() => expect(screen.queryByText(/This invitation was accepted/)).toBeNull());
    await user.click(await screen.findByRole('button', { name: 'Join' }));
    await waitFor(() => expect(accepted).toEqual([{ token: 'tok-old' }, { token: 'tok-new' }]));
  });

  test('Given an invitation no longer open, when the person joins, then the refusal of the API is said, and they stay where they are', async () => {
    const user = userEvent.setup();
    server.use(
      offering(offer()),
      get('/me', meView({ member: false })),
      http.post(apiUrl('/invitations/accept'), () =>
        refusal(400, {
          code: 'INVITATION_NOT_OPEN',
          message: 'This invitation was accepted, revoked or has expired: ask for a new one.',
        }),
      ),
    );
    renderPage(<JoinPage />, { route: '/join#tok-old' });

    await user.click(await screen.findByRole('button', { name: 'Join' }));

    expect(
      await screen.findByText(
        'This invitation was accepted, revoked or has expired: ask for a new one.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join' })).toBeTruthy();
  });
});

describe('The page an invitation opens (/join), before signing in (D115)', () => {
  test('Given a link no longer open, when the page reads it, then the refusal is said in the card, with nothing to press', async () => {
    server.use(
      http.post(apiUrl('/invitations/lookup'), () =>
        refusal(400, {
          code: 'INVITATION_NOT_OPEN',
          message: 'This invitation was accepted, revoked or has expired: ask for a new one.',
        }),
      ),
    );
    renderPage(<JoinPage />, { route: '/join#tok-old' });

    expect(await screen.findByText(/This invitation was accepted/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Join an organization' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
  });

  test('Given an email that has an account and nobody signed in, when the page opens, then it asks to sign in, and the sign-in is told to bring the person back to this link', async () => {
    const user = userEvent.setup();
    server.use(offering(offer()), signedOut());
    const { router } = renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    expect(await screen.findByText('You already have an account.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Sign in to join' }));

    expect(router.state.location.pathname).toBe('/sign-in');
    // The token rides in the router's state, never in a URL a server would log.
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toEqual({ next: '/join#tok-ezra' });
  });

  test('Given an email with no account, when the person chooses a name and a password and joins, then the API is sent them with the token, and the page says where they are now', async () => {
    const user = userEvent.setup();
    let joinedWith: unknown = null;
    server.use(
      offering(offer(false, null)),
      http.get(apiUrl('/me'), () =>
        joinedWith === null
          ? refusal(401, { code: 'NOT_SIGNED_IN', message: 'Sign in to use the service.' })
          : HttpResponse.json(meView({ teams: [] })),
      ),
      http.post(apiUrl('/invitations/join'), async ({ request }) => {
        joinedWith = await request.json();
        return HttpResponse.json({ organizationId: 'org-acme', teamId: null });
      }),
    );
    const { router } = renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    expect(await screen.findByText('ezra@acme.com is invited as Member.')).toBeTruthy();
    await user.type(screen.getByLabelText('Your name'), 'Ezra Pound');
    await user.type(screen.getByLabelText('Choose a password'), 'a long password');
    await user.click(screen.getByRole('button', { name: 'Show the password' }));
    expect(screen.getByLabelText('Choose a password').getAttribute('type')).toBe('text');
    await user.click(screen.getByRole('button', { name: 'Join' }));

    expect(await screen.findByText('You joined Acme.')).toBeTruthy();
    expect(joinedWith).toEqual({
      token: 'tok-ezra',
      name: 'Ezra Pound',
      password: 'a long password',
    });
    expect(router.state.location.hash).toBe('');
  });

  test('Given an email with no account, when a password too short is joined with, then the form says what it needs and nothing is sent', async () => {
    const user = userEvent.setup();
    let sent = false;
    server.use(
      offering(offer(false)),
      signedOut(),
      http.post(apiUrl('/invitations/join'), () => {
        sent = true;
        return HttpResponse.json({ organizationId: 'org-acme', teamId: null });
      }),
    );
    renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    await user.type(await screen.findByLabelText('Your name'), 'Ezra');
    await user.type(screen.getByLabelText('Choose a password'), 'too short');
    await user.click(screen.getByRole('button', { name: 'Join' }));

    expect(await screen.findByText('Choose a password of 12 characters or more.')).toBeTruthy();
    expect(sent).toBe(false);
  });

  test('Given an email with no account, when the API refuses the join, then its sentence is said beside the form', async () => {
    const user = userEvent.setup();
    server.use(
      offering(offer(false)),
      signedOut(),
      http.post(apiUrl('/invitations/join'), () =>
        refusal(409, {
          code: 'ACCOUNT_EXISTS',
          message: 'You already have an account with this email: sign in, then join.',
        }),
      ),
    );
    renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    await user.type(await screen.findByLabelText('Your name'), 'Ezra');
    await user.type(screen.getByLabelText('Choose a password'), 'a long password');
    await user.click(screen.getByRole('button', { name: 'Join' }));

    expect(
      await screen.findByText('You already have an account with this email: sign in, then join.'),
    ).toBeTruthy();
  });

  test('Given a link without its token, when the page opens, then it says the link is not valid, with nothing to press', () => {
    renderPage(<JoinPage />, { route: '/join' });

    expect(screen.getByText('This link is not valid: open the one you were sent.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Back to Tillerly' })).toBeNull();
  });

  test('Given Tillerly Desktop’s window, which has no address bar, when a link opens the page, then it leads back to the dashboard’s root, whatever the link — read or not', async () => {
    hosting.client = 'desktop';
    server.use(offering(offer()), signedOut());
    renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    expect(await screen.findByText('Sign in to join')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to Tillerly' }).getAttribute('href')).toBe('/');

    renderPage(<JoinPage />, { route: '/join' });
    expect(screen.getAllByRole('link', { name: 'Back to Tillerly' })).toHaveLength(2);
    hosting.client = 'browser';
  });

  test('Given an email with an account and who is asking unreadable, when the page opens, then it says so with Try again, and never asks a person maybe signed in to sign in', async () => {
    const user = userEvent.setup();
    let read = 0;
    server.use(
      offering(offer()),
      http.get(apiUrl('/me'), () => {
        read += 1;
        return refusal(500, { code: 'INTERNAL', message: 'The service failed: see its log.' });
      }),
    );
    renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    expect(await screen.findByText(/The service failed/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Sign in to join' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(read).toBe(2));
  });
});

describe('The page an invitation opens, on the hosted dashboard outside Tillerly Desktop (D180)', () => {
  test('Given a link with its token, when the page opens, then it names the organization and hands the link to the application — its token in the fragment —, accepting nothing', async () => {
    hosting.handsOff = true;
    let accepted = false;
    server.use(
      offering(offer()),
      http.post(apiUrl('/invitations/accept'), () => {
        accepted = true;
        return HttpResponse.json({ organizationId: 'org-acme', teamId: null });
      }),
    );
    renderPage(<JoinPage />, { route: '/join#tok-ezra' });

    expect(await screen.findByRole('heading', { name: 'You’re invited to Acme' })).toBeTruthy();
    expect(screen.getByText('Open this invitation in Tillerly Desktop.')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open in Tillerly Desktop' }).getAttribute('href'),
    ).toBe('tillerly://join#tok-ezra');
    expect(screen.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(accepted).toBe(false);
    hosting.handsOff = false;
  });
});

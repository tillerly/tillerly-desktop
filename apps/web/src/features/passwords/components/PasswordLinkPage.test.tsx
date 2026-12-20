import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render';
import { PasswordLinkPage } from './PasswordLinkPage';

// PasswordLinkPage, the page a password link opens (/password), driven against the API's answers
// mocked: a password set and sent with the token, one too short, a link expired or used, a link
// with no token, and on the hosted dashboard the link handed to the application (D180).

// The hosted build, outside the application (D180), as a test turns it on; and where the page runs, a
// browser unless Tillerly Desktop's window.
const hosting = vi.hoisted(() => ({ handsOff: false, client: 'browser' as 'browser' | 'desktop' }));
vi.mock('@/lib/desktop/desktop', async (original) => {
  const actual = await original<typeof import('@/lib/desktop/desktop')>();
  return {
    outsideLinkOf: actual.outsideLinkOf,
    handsOff: () => hosting.handsOff,
    clientOf: () => hosting.client,
  };
});

const NOT_OPEN = {
  code: 'PASSWORD_LINK_NOT_OPEN',
  message: 'This link has expired or was already used. Ask for a new one.',
};

const lookingUp = () =>
  http.post(apiUrl('/password-links/lookup'), () =>
    HttpResponse.json({ email: 'grace@acme.example' }),
  );

describe('The page a password link opens (/password)', () => {
  test('Given a link with its token, when the person sets a password, then the page beside the product asks for it, the token and the password are sent, and the root opens without the token', async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    server.use(
      lookingUp(),
      http.post(apiUrl('/password-links/use'), async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderPage(<PasswordLinkPage />, { route: '/password#tok-grace' });

    expect(await screen.findByText('For grace@acme.example.')).toBeTruthy();
    // On the two halves of Sign in: the product beside the form.
    expect(screen.getByText('Keep the decisions.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Set your password' })).toBeTruthy();
    await user.type(screen.getByLabelText('New password'), 'a long new password');
    await user.click(screen.getByRole('button', { name: 'Set password' }));

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(sent).toEqual({ token: 'tok-grace', password: 'a long new password' });
    expect(router.state.location.hash).toBe('');
  });

  test('Given a password too short, when it is set, then the form says why and nothing is sent', async () => {
    const user = userEvent.setup();
    let sent = false;
    server.use(
      lookingUp(),
      http.post(apiUrl('/password-links/use'), () => {
        sent = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage(<PasswordLinkPage />, { route: '/password#tok-grace' });

    await user.type(await screen.findByLabelText('New password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Set password' }));

    expect(await screen.findByText('Choose a password of 12 characters or more.')).toBeTruthy();
    expect(sent).toBe(false);
  });

  test('Given a link expired or used, when the page opens, then it says so with the API sentence and asks nothing', async () => {
    server.use(http.post(apiUrl('/password-links/lookup'), () => refusal(404, NOT_OPEN)));
    renderPage(<PasswordLinkPage />, { route: '/password#tok-old' });

    expect(await screen.findByText(NOT_OPEN.message)).toBeTruthy();
    expect(screen.queryByLabelText('New password')).toBeNull();
  });

  test('Given a link with no token, when the page opens, then it says the link is not valid', () => {
    renderPage(<PasswordLinkPage />, { route: '/password' });

    expect(screen.getByText('This link is not valid: open the one you were sent.')).toBeTruthy();
  });
});

describe('The page a password link opens, on the hosted dashboard outside Tillerly Desktop (D180)', () => {
  test('Given a link with its token, when the page opens, then it hands the link to the application, its token in the fragment, and sets nothing', async () => {
    hosting.handsOff = true;
    let used = false;
    server.use(
      lookingUp(),
      http.post(apiUrl('/password-links/use'), () => {
        used = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage(<PasswordLinkPage />, { route: '/password#tok-grace' });

    expect(await screen.findByText('Open this link in Tillerly Desktop.')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open in Tillerly Desktop' }).getAttribute('href'),
    ).toBe('tillerly://password#tok-grace');
    expect(screen.queryByLabelText('New password')).toBeNull();
    expect(used).toBe(false);
    hosting.handsOff = false;
  });
});

describe('The page a password link opens, in Tillerly Desktop’s window (D180)', () => {
  test('Given a link opened in the window, which has no address bar, when the page shows, then it leads back to the dashboard’s root, with a token or without; in a browser it does not', async () => {
    hosting.client = 'desktop';
    server.use(lookingUp());
    renderPage(<PasswordLinkPage />, { route: '/password#tok-grace' });

    expect(
      (await screen.findByRole('link', { name: 'Back to Tillerly' })).getAttribute('href'),
    ).toBe('/');

    renderPage(<PasswordLinkPage />, { route: '/password' });
    expect(screen.getAllByRole('link', { name: 'Back to Tillerly' })).toHaveLength(2);

    hosting.client = 'browser';
    renderPage(<PasswordLinkPage />, { route: '/password' });
    expect(screen.getAllByRole('link', { name: 'Back to Tillerly' })).toHaveLength(2);
  });
});

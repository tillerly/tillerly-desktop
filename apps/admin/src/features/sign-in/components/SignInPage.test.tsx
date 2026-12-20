import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes } from '@/test/render';
import { SIGN_IN_PATH } from '../paths';
import { SignInPage } from './SignInPage';

// The control panel's sign-in page (D115, D116): signed in, back to the page the person was sent
// away from; a wrong password is the API's refusal, said on the page; a field that needs more is
// said before anything is sent; the product beside the form; a forgotten password asks another
// super admin, no email sent.

// The sign-in page, and the pages it leads back to: each a heading that says which it is.
const openSignIn = (state?: unknown) => {
  const rendered = renderRoutes(
    [
      { path: SIGN_IN_PATH, element: <SignInPage /> },
      { path: '/', element: <h1>Home</h1> },
      { path: '/prompt-blocks', element: <h1>Prompt blocks</h1> },
    ],
    '/',
  );
  void rendered.router.navigate(SIGN_IN_PATH, { state });
  return rendered;
};

const fill = async (email: string, password: string) => {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return user;
};

describe('The sign-in page (/sign-in, D115)', () => {
  test('Given an email and a password, when the person signs in, then the API is sent them, and the page they were sent away from opens', async () => {
    let sent: unknown = null;
    server.use(
      http.post(apiUrl('/sign-in'), async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = openSignIn({ next: '/prompt-blocks' });

    await fill(' Ada@Acme.com ', 'a long password');

    expect(await screen.findByRole('heading', { name: 'Prompt blocks' })).toBeTruthy();
    expect(sent).toEqual({ email: 'ada@acme.com', password: 'a long password' });
    expect(router.state.location.pathname).toBe('/prompt-blocks');
  });

  test.each([
    ['no page to go back to', undefined],
    ['another site', { next: '//evil.example' }],
  ])('Given %s, when the person signs in, then the home opens', async (_case, state) => {
    server.use(http.post(apiUrl('/sign-in'), () => new HttpResponse(null, { status: 204 })));
    openSignIn(state);

    await fill('ada@acme.com', 'a long password');

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeTruthy();
  });

  test('Given a wrong password, when the person signs in, then the refusal of the API is said until a field is edited, and they stay on the page', async () => {
    server.use(
      http.post(apiUrl('/sign-in'), () =>
        refusal(401, { code: 'SIGN_IN_REFUSED', message: 'Email or password is wrong.' }),
      ),
    );
    const { router } = openSignIn();

    const user = await fill('ada@acme.com', 'wrong password');

    expect(await screen.findByText('Email or password is wrong.')).toBeTruthy();
    // The password typed again: the refusal spoke of the last one sent.
    await user.type(screen.getByLabelText('Password'), '!');
    expect(screen.queryByText('Email or password is wrong.')).toBeNull();
    expect(router.state.location.pathname).toBe(SIGN_IN_PATH);
  });

  test('Given an email that is no email and no password, when the person signs in, then each field says what it needs and nothing is sent', async () => {
    let sent = false;
    server.use(
      http.post(apiUrl('/sign-in'), () => {
        sent = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openSignIn();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Email'), 'ada');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter an email address.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(sent).toBe(false);
  });

  test('Given the page, when it is read, then the product is beside the form — its name, its claim, where the agents run — and the form says it is the super admins’ (07-sign-in, D116)', async () => {
    openSignIn();

    expect(await screen.findByRole('heading', { name: 'Sign in', level: 1 })).toBeTruthy();
    expect(
      screen.getByText('The control panel, for the super admins of the platform.'),
    ).toBeTruthy();
    expect(screen.getByText('Tillerly')).toBeTruthy();
    expect(screen.getByText('Hand off the work.')).toBeTruthy();
    expect(screen.getByText('Keep the decisions.')).toBeTruthy();
    expect(screen.getByText('Agents run in your OS sandbox, on your machine.')).toBeTruthy();
    expect(screen.queryByText(/invitation/)).toBeNull();
  });

  test('Given a forgotten password, when the page is read, then it says to ask another super admin for a link: no email is sent', async () => {
    openSignIn();

    expect(
      await screen.findByText(
        'Forgot your password? Ask another super admin for a link to set a new one.',
      ),
    ).toBeTruthy();
  });
});

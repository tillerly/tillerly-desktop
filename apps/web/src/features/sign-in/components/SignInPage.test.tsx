import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, outsideEveryTenant } from '@/test/render';
import { SIGN_IN_PATH } from '@/lib/pages/paths/sign-in';
import { SignInPage } from './SignInPage';

// SignInPage (/sign-in, D115), driven against the API's answers mocked: a sign-in that opens the
// page the person was sent away from, a wrong password's refusal, fields that say what they need
// with nothing sent, the product beside the form, and the link to a password's reset.

// The sign-in page, and the pages it leads back to: each a heading that says which it is.
const openSignIn = (state?: unknown) => {
  const rendered = renderRoutes(
    [
      { path: SIGN_IN_PATH, element: <SignInPage /> },
      { path: '/', element: <h1>Home</h1> },
      { path: '/plans', element: <h1>Plans</h1> },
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

outsideEveryTenant();

describe('The sign-in page (/sign-in, D115)', () => {
  test('Given an email and a password, when the person signs in, then the API is sent them, and the page they were sent away from opens', async () => {
    let sent: unknown = null;
    server.use(
      http.post(apiUrl('/sign-in'), async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = openSignIn({ next: '/plans' });

    await fill(' Ada@Acme.com ', 'a long password');

    expect(await screen.findByRole('heading', { name: 'Plans' })).toBeTruthy();
    expect(sent).toEqual({ email: 'ada@acme.com', password: 'a long password' });
    expect(router.state.location.pathname).toBe('/plans');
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

    const email = await screen.findByText('Enter an email address.');
    const password = screen.getByText('Enter your password.');
    // Each sentence describes its own control: read again on the field, after its label.
    expect(screen.getByLabelText('Email').getAttribute('aria-describedby')).toBe(email.id);
    expect(screen.getByLabelText('Password').getAttribute('aria-describedby')).toBe(password.id);
    expect(sent).toBe(false);
  });

  test('Given the page, when it is read, then the product is beside the form — its name, its claim, where the agents run — and the form leads to an account created alone, the invitation’s line kept (07-sign-in)', async () => {
    openSignIn();

    expect(await screen.findByRole('heading', { name: 'Sign in', level: 1 })).toBeTruthy();
    expect(screen.getByText('With your email and password.')).toBeTruthy();
    expect(screen.getByText('Tillerly')).toBeTruthy();
    expect(screen.getByText('Hand off the work.')).toBeTruthy();
    expect(screen.getByText('Keep the decisions.')).toBeTruthy();
    expect(screen.getByText('Agents run in your OS sandbox, on your machine.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Create one' }).getAttribute('href')).toBe('/register');
    expect(
      screen.getByText('Invited to an organization? Open the link in your invitation.'),
    ).toBeTruthy();
  });

  test('Given a forgotten password, when the page is read, then beside the password’s label a link leads to its reset by email, and the password keeps its own name', async () => {
    openSignIn();

    const forgotten = await screen.findByRole('link', { name: 'Forgot your password?' });
    expect(forgotten.getAttribute('href')).toBe('/password-reset');
    expect(screen.getByLabelText('Password')).toBeTruthy();
  });
});

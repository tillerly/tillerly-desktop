import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { usePasswordResetBodySchema } from '@tillerly/contracts/password-resets/password-resets.validators';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes, outsideEveryTenant } from '@/test/render';
import { PASSWORD_RESET_PATH } from '@/lib/pages/paths/password-resets';
import { PasswordResetPage } from './PasswordResetPage';

// A password forgotten, on its page: the code sent and used with a new password — never saying
// whether an account uses the email — and the person in at once; a wrong code, a password too
// short, a new code asked, another email chosen, and the way back to the sign-in.

// The reset's page, and the root it leads to, which opens the tenant opened when the URL names
// none.
const openReset = () =>
  renderRoutes(
    [
      { path: PASSWORD_RESET_PATH, element: <PasswordResetPage /> },
      { path: '/', element: <h1>Home</h1> },
      { path: '/sign-in', element: <h1>Sign in page</h1> },
    ],
    PASSWORD_RESET_PATH,
  );

interface Sent {
  asked: unknown[];
  used: unknown[];
}

const resetApi = (rightCode: string): Sent => {
  const sent: Sent = { asked: [], used: [] };
  server.use(
    http.post(apiUrl('/password-resets'), async ({ request }) => {
      sent.asked.push(await request.json());
      return new HttpResponse(null, { status: 202 });
    }),
    http.post(apiUrl('/password-resets/use'), async ({ request }) => {
      const body = usePasswordResetBodySchema.parse(await request.json());
      sent.used.push(body);
      return body.code === rightCode
        ? new HttpResponse(null, { status: 200 })
        : refusal(400, {
            code: 'PASSWORD_RESET_CODE_REFUSED',
            message: 'This code is not right, or no longer valid: ask for a new one.',
          });
    }),
  );
  return sent;
};

const askCode = async () => {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Email'), 'ada@acme.com');
  await user.click(screen.getByRole('button', { name: 'Send a code' }));
  return user;
};

outsideEveryTenant();

describe('A password forgotten (/password-reset)', () => {
  test('Given an email, when a code is sent and used with a new password, then the code’s step never says whether an account uses it, and the person goes in at once', async () => {
    const sent = resetApi('482913');
    const { router } = openReset();

    const user = await askCode();
    expect(
      await screen.findByText('If an account uses ada@acme.com, we sent it a code of 6 digits.'),
    ).toBeTruthy();
    expect(screen.getByText('Signs you out everywhere else.')).toBeTruthy();
    await user.type(screen.getByLabelText('Code'), '482913');
    await user.type(screen.getByLabelText('New password'), 'a new long password');
    await user.click(screen.getByRole('button', { name: 'Set the new password' }));

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/');
    expect(sent.asked).toEqual([{ email: 'ada@acme.com' }]);
    expect(sent.used).toEqual([
      { email: 'ada@acme.com', code: '482913', password: 'a new long password' },
    ]);
  });

  test('Given a wrong code, when it is used, then the API’s sentence says so until the code is typed again, and the person stays on the code', async () => {
    resetApi('482913');
    openReset();

    const user = await askCode();
    await user.type(await screen.findByLabelText('Code'), '000000');
    await user.type(screen.getByLabelText('New password'), 'a new long password');
    await user.click(screen.getByRole('button', { name: 'Set the new password' }));

    expect(
      await screen.findByText('This code is not right, or no longer valid: ask for a new one.'),
    ).toBeTruthy();
    await user.clear(screen.getByLabelText('Code'));
    expect(
      screen.queryByText('This code is not right, or no longer valid: ask for a new one.'),
    ).toBeNull();
  });

  test('Given a password too short, when it is set, then the field says what it needs and nothing is sent', async () => {
    const sent = resetApi('482913');
    openReset();

    const user = await askCode();
    await user.type(await screen.findByLabelText('Code'), '482913');
    await user.type(screen.getByLabelText('New password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Set the new password' }));

    const sentence = await screen.findByText(/Choose a password of \d+ characters or more\./);
    expect(screen.getByLabelText('New password').getAttribute('aria-describedby')).toBe(
      sentence.id,
    );
    expect(sent.used).toEqual([]);
  });

  test('Given the code’s step, when a new code is asked, then the same email is sent again; when another email is chosen, then the first step returns', async () => {
    const sent = resetApi('482913');
    openReset();

    const user = await askCode();
    await user.click(await screen.findByRole('button', { name: 'Send a new code' }));
    await expect.poll(() => sent.asked.length).toBe(2);
    await user.click(screen.getByRole('button', { name: 'Use another email' }));

    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeTruthy();
  });

  test('Given the first step, when the person goes back, then the sign-in opens', async () => {
    openReset();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('link', { name: 'Back to sign in' }));

    expect(await screen.findByRole('heading', { name: 'Sign in page' })).toBeTruthy();
  });
});

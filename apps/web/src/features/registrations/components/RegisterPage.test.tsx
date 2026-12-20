import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { verifyRegistrationBodySchema } from '@tillerly/contracts/registrations/registrations.validators';
import { apiUrl, refusal } from '@/mocks/handlers';
import { server } from '@/mocks/server';
import { renderRoutes } from '@/test/render';
import { REGISTER_PATH } from '@/lib/pages/paths/registrations';
import { RegisterPage } from './RegisterPage';

// A person registers on its page (D174): name, email and password, then the code, whose right one
// opens their own tenant; a wrong code, a code of the wrong shape, a new code asked, another email
// chosen with what was typed kept, and too many codes sent.

// The registration's page, and the tenant's home it leads to: a heading that says which it is.
const openRegister = () =>
  renderRoutes(
    [
      { path: REGISTER_PATH, element: <RegisterPage /> },
      { path: '/t/:tenantId', element: <h1>Their own tenant</h1> },
    ],
    REGISTER_PATH,
  );

interface Sent {
  registrations: unknown[];
  verified: unknown[];
}

// The API's registration, which keeps what it was sent; the code given answers as the API does.
const registrationApi = (rightCode: string): Sent => {
  const sent: Sent = { registrations: [], verified: [] };
  server.use(
    http.post(apiUrl('/registrations'), async ({ request }) => {
      sent.registrations.push(await request.json());
      return new HttpResponse(null, { status: 202 });
    }),
    http.post(apiUrl('/registrations/verify'), async ({ request }) => {
      const body = verifyRegistrationBodySchema.parse(await request.json());
      sent.verified.push(body);
      return body.code === rightCode
        ? HttpResponse.json({ tenantId: 'tenant-ada' })
        : refusal(400, {
            code: 'REGISTRATION_CODE_REFUSED',
            message: 'This code is not right, or no longer valid: ask for a new one.',
          });
    }),
  );
  return sent;
};

const fillDetails = async () => {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Name'), 'Ada Lovelace');
  await user.type(screen.getByLabelText('Email'), 'ada@acme.com');
  await user.type(screen.getByLabelText('Password'), 'a long password');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  return user;
};

describe('A person registers (/register, D174)', () => {
  test('Given a name, an email and a password, when the person creates their account, then the code is asked for, the email named, and the right code opens their own tenant', async () => {
    const sent = registrationApi('482913');
    const { router } = openRegister();

    const user = await fillDetails();
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeTruthy();
    expect(
      screen.getByText('We sent a code of 6 digits to ada@acme.com. It works for 15 minutes.'),
    ).toBeTruthy();
    await user.type(screen.getByLabelText('Code'), '482913');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    expect(await screen.findByRole('heading', { name: 'Their own tenant' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/t/tenant-ada/');
    expect(sent.registrations).toEqual([
      { email: 'ada@acme.com', name: 'Ada Lovelace', password: 'a long password' },
    ]);
    expect(sent.verified).toEqual([
      { email: 'ada@acme.com', code: '482913', password: 'a long password' },
    ]);
  });

  test('Given a code that is wrong, when it is verified, then the API’s sentence says so beside the form until the code is typed again, and the person stays on the code', async () => {
    registrationApi('482913');
    openRegister();

    const user = await fillDetails();
    await user.type(await screen.findByLabelText('Code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    expect(
      await screen.findByText('This code is not right, or no longer valid: ask for a new one.'),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Check your email' })).toBeTruthy();
    await user.clear(screen.getByLabelText('Code'));
    expect(
      screen.queryByText('This code is not right, or no longer valid: ask for a new one.'),
    ).toBeNull();
  });

  test('Given the code’s step, when a new code is asked, then the same registration is sent again; when another email is chosen, then the first step returns with what was typed', async () => {
    const sent = registrationApi('482913');
    openRegister();

    const user = await fillDetails();
    await user.click(await screen.findByRole('button', { name: 'Send a new code' }));
    await expect.poll(() => sent.registrations.length).toBe(2);
    await user.click(screen.getByRole('button', { name: 'Use another email' }));

    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@acme.com');
  });

  test('Given a code of letters or too short, when it is verified, then the field says what it needs and nothing is sent', async () => {
    const sent = registrationApi('482913');
    openRegister();

    const user = await fillDetails();
    await user.type(await screen.findByLabelText('Code'), 'ab12');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    const sentence = await screen.findByText('Enter the 6 digits of the code.');
    expect(screen.getByLabelText('Code').getAttribute('aria-describedby')).toBe(sentence.id);
    expect((screen.getByLabelText('Code') as HTMLInputElement).value).toBe('12');
    expect(sent.verified).toEqual([]);
  });

  test('Given too many codes sent, when a new one is asked, then the errors bundle’s sentence says to wait', async () => {
    registrationApi('482913');
    openRegister();
    const user = await fillDetails();
    server.use(
      http.post(apiUrl('/registrations'), () =>
        refusal(429, {
          code: 'TOO_MANY_CODES_SENT',
          message: 'Too many codes: try again in 12 minutes.',
        }),
      ),
    );

    await user.click(await screen.findByRole('button', { name: 'Send a new code' }));

    expect(
      await screen.findByText(
        'Too many codes were sent to this email. Wait a few minutes, then ask for a new one.',
      ),
    ).toBeTruthy();
  });
});

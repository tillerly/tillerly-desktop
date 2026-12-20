import type { APIResponse, Page, Response } from '@playwright/test';
import { ENTITLEMENT } from '@tillerly/contracts/entitlements/entitlements.constants';
import type { MeView } from '@tillerly/contracts/members/members.types';
import type { TenantSettingsView } from '@tillerly/contracts/tenant-settings/tenant-settings.types';
import { DASHBOARD_URL, DEVELOPER } from '../stack/stack.constants';
import { expect, test } from './support/answers';
import { codeIn, mailCountOf, mailTo, recipientOf } from './support/mailbox';
import { StackApi } from './support/stack-api';
import type { MeRow } from './support/support.interface';

// A person's own way in (D174): they register with a code sent to their email — born online with their
// own tenant and its settings (D199) —, are refused an organization of their own — a super admin's to make, for now —, forget their password and choose
// another with a new code, then sign in with it. The pages drive them as the person would; the codes
// are read from development's Mailpit, each test's recipients its own.

const PASSWORD = 'a password of the registrations';
// A tenant's log retention when nobody changed it: the column's default (`@default(30)`).
const DEFAULT_LOG_RETENTION_DAYS = 30;
const NEW_PASSWORD = 'a new password of the registrations';

// A request of the dashboard's before any sign-in, or signed in by the page's cookie: a write carries
// the dashboard's Origin.
const postFrom = (page: Page, path: string, data: object): Promise<APIResponse> =>
  page.request.post(`/api${path}`, { data, headers: { Origin: DASHBOARD_URL } });

const codeOf = async (response: APIResponse | Response): Promise<string> =>
  ((await response.json()) as { code: string }).code;

test.describe('A person’s own way in', () => {
  test('Given a new email, when the person creates their account from the sign-in page, types the code sent to it, opens a new plan with no repository yet, forgets their password and chooses another from the sign-in page with a new code, then each time their own tenant’s Work opens, and no route makes them an organization', async ({
    page,
  }) => {
    const email = recipientOf('registrations');
    const api = new StackApi(page);

    // From the sign-in page: No account yet? Create one — the two steps of /register.
    await page.goto('/sign-in');
    await expect(page.getByText('With your email and password.')).toBeVisible();
    await expect(
      page.getByText('Invited to an organization? Open the link in your invitation.'),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Create one' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Name' }).fill('Ada');
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.getByText(`We sent a code of 6 digits to ${email}.`)).toBeVisible();
    expect((await mailTo(email)).subject).toBe('Your Tillerly code');

    // The code typed: their own tenant opens, on Work, the password never in the URL.
    await page.getByRole('textbox', { name: 'Code' }).fill(await codeIn(email));
    await page.getByRole('button', { name: 'Verify' }).click();
    await page.waitForURL(/\/t\/[^/]+\/work$/);
    await expect(page.getByRole('heading', { name: 'Work', level: 1 })).toBeVisible();
    expect(page.url()).not.toContain(PASSWORD);
    const { tenants } = await api.get<MeRow>('/me');
    const tenantId = tenants[0]?.id ?? '';
    expect(tenants).toEqual([
      { id: tenantId, memberId: expect.any(String), kind: 'personal', name: null, role: null },
    ]);
    expect(new URL(page.url()).pathname).toBe(`/t/${tenantId}/work`);

    // No repository yet: a new plan's list says so and where they come from, never that a search
    // matched none; its link opens Settings › Projects.
    await page.goto(`/t/${tenantId}/plans/new`);
    await expect(
      page.getByText('No repository yet: import yours or set their folder on Settings › Projects.'),
    ).toBeVisible();
    await expect(page.getByText('No repository matches.')).toHaveCount(0);
    await page.getByRole('link', { name: 'Settings › Projects' }).click();
    await expect(page).toHaveURL(new RegExp(`/t/${tenantId}/settings/projects$`));
    await page.goto(`/t/${tenantId}/work`);

    // Born whole (D199): online by their registration, their own tenant with its settings.
    expect((await api.get<MeView>('/me')).entitlements).toEqual([ENTITLEMENT.online]);
    expect(
      (await api.get<TenantSettingsView>(`/tenants/${tenantId}/settings`)).logRetentionDays,
    ).toBe(DEFAULT_LOG_RETENTION_DAYS);

    // No organization of their own: the route is gone, and they stay in their own tenant alone.
    const organization = await postFrom(page, '/organizations', {
      name: 'Acme',
      teamName: 'Platform',
    });
    expect(organization.status()).toBe(404);
    expect((await api.get<MeRow>('/me')).tenants).toEqual([
      { id: tenantId, memberId: expect.any(String), kind: 'personal', name: null, role: null },
    ]);

    // Their password forgotten, from the sign-in page: the email, then the code — which
    // never says whether an account uses it — and the new password; they go in at once.
    await page.context().clearCookies();
    await page.goto('/sign-in');
    await page.getByRole('link', { name: 'Forgot your password?' }).click();
    await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('button', { name: 'Send a code' }).click();
    await expect(
      page.getByText(`If an account uses ${email}, we sent it a code of 6 digits.`),
    ).toBeVisible();
    expect((await mailTo(email, 2)).subject).toBe('Your Tillerly code to choose a new password');
    await page.getByRole('textbox', { name: 'Code' }).fill(await codeIn(email, 2));
    await page.getByRole('textbox', { name: 'New password' }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Set the new password' }).click();
    await page.waitForURL(`**/t/${tenantId}/work`);

    // Signed out, they sign in with the new password: their own tenant's Work again.
    await page.context().clearCookies();
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('textbox', { name: 'Password' }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(`**/t/${tenantId}/work`);
    await expect(page.getByRole('heading', { name: 'Work', level: 1 })).toBeVisible();
  });

  test('Given an email that has an account, when someone registers with it, then the same 202, and the email is told it already has an account, with no code', async ({
    page,
  }) => {
    const before = await mailCountOf(DEVELOPER.email);

    const answer = await postFrom(page, '/registrations', {
      email: DEVELOPER.email,
      name: 'Someone',
      password: PASSWORD,
    });

    expect(answer.status()).toBe(202);
    expect(await answer.text()).toBe('');
    const mail = await mailTo(DEVELOPER.email, before + 1);
    expect(mail.subject).toBe('You already have a Tillerly account');
    expect(mail.text).not.toMatch(/\b\d{6}\b/);
  });

  test('Given a code typed wrong, then a fourth code asked in a quarter of an hour, when each is sent, then the code is refused REGISTRATION_CODE_REFUSED and the fourth TOO_MANY_CODES_SENT with Retry-After', async ({
    page,
  }) => {
    const email = recipientOf('registrations-refused');
    const register = () =>
      postFrom(page, '/registrations', { email, name: 'Grace', password: PASSWORD });
    await register();
    const code = await codeIn(email);
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');

    const refused = await postFrom(page, '/registrations/verify', {
      email,
      code: wrong,
      password: PASSWORD,
    });

    expect(refused.status()).toBe(400);
    expect(await codeOf(refused)).toBe('REGISTRATION_CODE_REFUSED');
    await register();
    await register();
    const tooMany = await register();
    expect(tooMany.status()).toBe(429);
    expect(await codeOf(tooMany)).toBe('TOO_MANY_CODES_SENT');
    expect(Number(tooMany.headers()['retry-after'])).toBeGreaterThan(0);
  });

  test('Given a password reset’s code asked from its page, when five wrong codes are typed there, then each is refused, the right one after them too — the code spent —, and the password is still the old one', async ({
    page,
  }) => {
    const email = recipientOf('resets-spent');
    await postFrom(page, '/registrations', { email, name: 'Grace', password: PASSWORD });
    await postFrom(page, '/registrations/verify', {
      email,
      code: await codeIn(email),
      password: PASSWORD,
    });
    await page.context().clearCookies();

    await page.goto('/password-reset');
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('button', { name: 'Send a code' }).click();
    const code = await codeIn(email, 2);
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');
    const refusal = page.getByText(
      'This code is not right, or no longer valid: ask for a new one.',
    );
    // A code typed with the new password, on the page: what the API answered it.
    const typed = async (typedCode: string): Promise<Response> => {
      await page.getByRole('textbox', { name: 'Code' }).fill(typedCode);
      await page.getByRole('textbox', { name: 'New password' }).fill(NEW_PASSWORD);
      const answer = page.waitForResponse('**/api/password-resets/use');
      await page.getByRole('button', { name: 'Set the new password' }).click();
      return answer;
    };

    for (let tries = 1; tries <= 5; tries += 1) {
      const answer = await typed(wrong);
      expect(answer.status()).toBe(400);
      expect(await codeOf(answer)).toBe('PASSWORD_RESET_CODE_REFUSED');
      await expect(refusal).toBeVisible();
    }
    const spent = await typed(code);
    expect(spent.status()).toBe(400);
    expect(await codeOf(spent)).toBe('PASSWORD_RESET_CODE_REFUSED');
    await expect(refusal).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/password-reset');

    // The password never changed: the old one still signs them in, the new one does not.
    expect((await postFrom(page, '/sign-in', { email, password: NEW_PASSWORD })).status()).toBe(
      401,
    );
    expect((await postFrom(page, '/sign-in', { email, password: PASSWORD })).status()).toBe(204);
  });
});

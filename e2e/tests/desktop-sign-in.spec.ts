import type { APIResponse, Page } from '@playwright/test';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { meViewSchema } from '@tillerly/contracts/members/members.validators';
import type { PairRunnerInput } from '@tillerly/contracts/runners/runners.types';
import {
  myRunnerViewSchema,
  runnerOnAnotherMachineAnswerSchema,
} from '@tillerly/contracts/runners/runners.validators';
import type { SignInBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { API_URL, DEVELOPER } from '../stack/stack.constants';
import { expect, test } from './support/answers';
import { createSuperAdmin } from './support/platform';
import { FakeRunner, forgetDeveloperRunner } from './support/runners';
import { signIn, StackApi } from './support/stack-api';

// Tillerly Desktop's main process, as the API sees it (D175): the application is not part of the
// stack, so its requests are driven here as the main process sends them, straight to the API with
// no browser between — `Tillerly-Client` on every one, `Tillerly-Device-Name` to begin a sign-in,
// whose token comes back in `Tillerly-Sign-In-Token` and goes again as a bearer, never a cookie —;
// the person's Runner paired from it, a second machine refused then replaced; and Settings › This machine
// in the browser, which shows the same Runner whichever tenant of the person's, pairs another
// machine once its revocation is confirmed (`replace`), its routes out of the tenant's mount. On
// this hosted API the sign-in with no password of a person's machine is no route (D185), and the
// member is online.

// Tillerly Desktop's headers, as its main process writes them on the wire (the protocol's
// `DESKTOP_HEADERS`, which the end-to-end tests may not import: `npm run boundaries`).
const DESKTOP_HEADERS = {
  client: 'tillerly-client',
  deviceName: 'tillerly-device-name',
  signInToken: 'tillerly-sign-in-token',
} as const;
const CLIENT = 'desktop/1.0.0';
const MACHINE = 'e2e-desktop';
const FIRST_MACHINE = 'e2e-desktop-first';
const SECOND_MACHINE = 'e2e-desktop-second';
const SIGN_IN_COOKIE = 'tillerly_sign_in';
const DEVELOPER_SIGN_IN: SignInBody = { email: DEVELOPER.email, password: DEVELOPER.password };

// The headers the main process sends: the application's own, and the HTTP ones it adds.
type DesktopHeader = (typeof DESKTOP_HEADERS)[keyof typeof DESKTOP_HEADERS];
type SentHeaders = Partial<Record<DesktopHeader | 'authorization' | 'cookie', string>>;

// What the main process adds to every request: its client, and its bearer once it has one.
const desktopHeaders = (token: string | null): SentHeaders =>
  token === null
    ? { [DESKTOP_HEADERS.client]: CLIENT }
    : { [DESKTOP_HEADERS.client]: CLIENT, authorization: `Bearer ${token}` };

// What begins a desktop sign-in: its client, and its machine named.
const BEGIN_HEADERS: SentHeaders = {
  [DESKTOP_HEADERS.client]: CLIENT,
  [DESKTOP_HEADERS.deviceName]: MACHINE,
};

// A request of the main process to the API: no Origin, no cookie of the dashboard's.
const fromDesktop = (
  page: Page,
  method: 'GET' | 'PUT' | 'DELETE',
  path: string,
  token: string | null,
  data?: PairRunnerInput,
): Promise<APIResponse> =>
  page.request.fetch(`${API_URL}/api${path}`, { method, data, headers: desktopHeaders(token) });

// The desktop sign-in begun: the route that begins one, with the machine named.
const signInFromDesktop = (page: Page): Promise<APIResponse> =>
  page.request.post(`${API_URL}/api/sign-in`, { data: DEVELOPER_SIGN_IN, headers: BEGIN_HEADERS });

const tokenOf = (response: APIResponse): string =>
  response.headers()[DESKTOP_HEADERS.signInToken] ?? '';

const refusalOf = async (response: APIResponse): Promise<string> =>
  errorAnswerSchema.parse(await response.json()).code;

const runnerNameOf = async (response: APIResponse): Promise<string | undefined> =>
  myRunnerViewSchema.parse(await response.json()).runner?.name;

test.describe('Tillerly Desktop’s sign-in and the Runner of a person (D175)', () => {
  let first: FakeRunner;
  let second: FakeRunner;

  test.beforeEach(async () => {
    await forgetDeveloperRunner();
    first = await FakeRunner.start();
    second = await FakeRunner.start();
  });

  test.afterEach(async () => {
    await first.stop();
    await second.stop();
    await forgetDeveloperRunner();
  });

  test('Given the main process, when it signs in, pairs its Runner, then a second machine’s, then signs out, then the token comes in a header and works as a bearer only, the second machine is refused naming the first until it replaces it, and the sign-out ends the bearer', async ({
    page,
  }) => {
    // On a hosted API, the sign-in with no password is no route (D185): the main process is
    // answered 404 before its secret is read, and signs in with a password.
    const local = await page.request.post(`${API_URL}/api/sign-ins/local`, {
      data: { secret: 'the local secret of a machine' },
      headers: BEGIN_HEADERS,
    });
    expect(local.status()).toBe(404);
    expect(await refusalOf(local)).toBe('LOCAL_SIGN_IN_NOT_FOUND');
    expect(local.headers()[DESKTOP_HEADERS.signInToken]).toBeUndefined();

    // Signed in: 204, its token in the header, no cookie, no body.
    const signedIn = await signInFromDesktop(page);
    expect(signedIn.status()).toBe(204);
    expect(signedIn.headers()['set-cookie']).toBeUndefined();
    expect(signedIn.headers()['cache-control']).toBe('no-store');
    const token = tokenOf(signedIn);
    expect(token).toMatch(/^[\w-]{43}$/);
    expect((await page.context().cookies()).length).toBe(0);

    // The bearer signs the member in in both their tenants; sent as a cookie, it signs nobody in;
    // with no client and no Origin, a write is still refused; a cookie beside it, the request is
    // refused whole.
    const me = await fromDesktop(page, 'GET', '/me', token);
    expect(me.status()).toBe(200);
    const meView = meViewSchema.parse(await me.json());
    expect(meView.tenants.map((tenant) => tenant.kind).sort()).toEqual([
      'organization',
      'personal',
    ]);
    // The member is online, given by the development seed (D185): the dashboard reads it here.
    expect(meView.entitlements).toEqual(['online']);
    const asCookie = await page.request.get(`${API_URL}/api/me`, {
      headers: { cookie: `${SIGN_IN_COOKIE}=${token}` },
    });
    expect(asCookie.status()).toBe(401);
    expect(await refusalOf(asCookie)).toBe('NOT_SIGNED_IN');
    const withoutClient = await page.request.put(`${API_URL}/api/runners/mine`, {
      data: { code: 'K7QM3XWD' },
      headers: { authorization: `Bearer ${token}` },
    });
    expect(withoutClient.status()).toBe(403);
    expect(await refusalOf(withoutClient)).toBe('ORIGIN_NOT_ALLOWED');
    const withCookie = await page.request.get(`${API_URL}/api/me`, {
      headers: { authorization: `Bearer ${token}`, cookie: `${SIGN_IN_COOKIE}=${token}` },
    });
    expect(withCookie.status()).toBe(400);
    expect(await refusalOf(withCookie)).toBe('ONE_IDENTITY_PER_REQUEST');

    // Its Runner paired by the main process: out of the tenant's routes, its claim naming the
    // person.
    const asked = await first.askToPair(FIRST_MACHINE);
    const paired = await fromDesktop(page, 'PUT', '/runners/mine', token, { code: asked.code });
    expect(paired.status()).toBe(200);
    const claimed = await first.claim(asked);
    expect(claimed.personName).toBe(claimed.memberName);
    expect(claimed.personName).not.toBe('');

    // A second machine: refused, naming the first, when it was last seen and its sessions;
    // nothing is revoked.
    const again = await second.askToPair(SECOND_MACHINE);
    const refused = await fromDesktop(page, 'PUT', '/runners/mine', token, { code: again.code });
    expect(refused.status()).toBe(409);
    expect(runnerOnAnotherMachineAnswerSchema.parse(await refused.json())).toMatchObject({
      code: 'RUNNER_ON_ANOTHER_MACHINE',
      machine: FIRST_MACHINE,
      runningSessions: 0,
    });
    expect(await first.configurationStatus()).toBe(200);

    // Replaced: the second machine's Runner is the person's, the first revoked.
    const replaced = await fromDesktop(page, 'PUT', '/runners/mine', token, {
      code: again.code,
      replace: true,
    });
    expect(replaced.status()).toBe(200);
    expect(await runnerNameOf(replaced)).toBe(SECOND_MACHINE);
    await second.claim(again);
    expect(await first.configurationStatus()).toBe(401);
    expect(await second.configurationStatus()).toBe(200);

    // Signed out by its bearer: the bearer signs nobody in any more.
    expect((await fromDesktop(page, 'DELETE', '/sign-in', token)).status()).toBe(204);
    const ended = await fromDesktop(page, 'GET', '/me', token);
    expect(ended.status()).toBe(401);
    expect(await refusalOf(ended)).toBe('NOT_SIGNED_IN');
  });

  test('Given a super admin’s password link, when the main process uses it, then it is refused DESKTOP_SIGN_IN_REFUSED and no password is set: the control panel is the browser’s', async ({
    page,
    request,
  }) => {
    const link = await createSuperAdmin(
      request,
      `e2e-desktop-root-${Date.now()}@acme.example`,
      'Root',
    );
    const linkToken = new URL(link).hash.slice(1);

    const used = await page.request.post(`${API_URL}/api/password-links/use`, {
      data: { token: linkToken, password: 'the password of a desktop root' },
      headers: BEGIN_HEADERS,
    });

    expect(used.status()).toBe(403);
    expect(await refusalOf(used)).toBe('DESKTOP_SIGN_IN_REFUSED');
    expect(tokenOf(used)).toBe('');
    // The link is still open: no password was set by the refused use.
    const lookup = await page.request.post(`${API_URL}/api/password-links/lookup`, {
      data: { token: linkToken },
      headers: desktopHeaders(null),
    });
    expect(lookup.status()).toBe(200);
  });

  test('Given the Runner the main process paired, when the member opens Settings › This machine in the browser and pairs another machine from its link, then the page shows the first, its routes answer it with no tenant twin, and the second replaces it once its revocation is confirmed', async ({
    page,
  }) => {
    const token = tokenOf(await signInFromDesktop(page));
    const asked = await first.askToPair(FIRST_MACHINE);
    expect(
      (await fromDesktop(page, 'PUT', '/runners/mine', token, { code: asked.code })).status(),
    ).toBe(200);
    await first.claim(asked);

    await signIn(page);
    const api = new StackApi(page);
    await page.goto('/settings/runner');
    await expect(page.getByText(FIRST_MACHINE).first()).toBeVisible();

    // The person's Runner, whichever tenant of theirs: no route of a tenant answers it.
    const { tenants } = meViewSchema.parse(await api.get('/me'));
    expect(tenants.length).toBe(2);
    for (const tenant of tenants) {
      const inTenant = await page.request.get(`/api/tenants/${tenant.id}/runners/mine`);
      expect(inTenant.status(), `the Runner in ${tenant.kind}`).toBe(404);
    }

    // Another machine, from the link its Runner prints: the dashboard asks first, then sends
    // `replace`, and the first machine's Runner is revoked.
    const again = await second.askToPair(SECOND_MACHINE);
    await page.goto(`/settings/runner?code=${again.code}`);
    const pairAnother = page.getByRole('region', { name: 'Pair another machine' });
    await expect(pairAnother.getByText(`Machine named “${SECOND_MACHINE}”`)).toBeVisible();
    await pairAnother.getByRole('button', { name: 'Pair with this code' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(`Pairing it revokes ${FIRST_MACHINE}.`);
    await dialog.getByRole('button', { name: 'Pair this machine' }).click();
    await expect(page.getByRole('main').getByText(SECOND_MACHINE, { exact: true })).toBeVisible();
    // The form starts over: the link's code spent and gone from the URL, nothing said of it.
    await expect(pairAnother.getByRole('textbox', { name: 'Code' })).toHaveValue('');
    await expect(page).not.toHaveURL(/code=/);
    await expect(
      pairAnother.getByText('This code is not one a machine is asking with.'),
    ).toHaveCount(0);
    await second.claim(again);
    expect(await first.configurationStatus()).toBe(401);
  });
});

import { expect, test } from './support/answers';
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join, resolve } from 'node:path';
import type { ElectronApplication } from '@playwright/test';
import type { DatabaseError } from 'pg';
import { z } from 'zod';
import {
  ENTITLEMENT,
  ONLINE_ENTITLEMENT_REQUIRED,
  ONLINE_INSTANCE_REQUIRED,
} from '@tillerly/contracts/entitlements/entitlements.constants';
import { meViewSchema } from '@tillerly/contracts/members/members.validators';
import {
  connectorViewSchema,
  connectorViewsSchema,
} from '@tillerly/contracts/connectors/connectors.validators';
import { LOCAL_SECRET_REFUSED } from '@tillerly/contracts/sign-ins/local/local-sign-ins.constants';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { ROOT } from '../stack/stack.constants';
import {
  asRole,
  failedMachine,
  localSecretOf,
  runCarriedRunner,
  startLocalStack,
  stopLocalStack,
  waitingMachine,
} from './support/local-stack';
import type { LocalStack } from './support/support.interface';
import {
  answerQuestions,
  askedBy,
  breakRunner,
  commandsOf,
  cookiesOf,
  DASHBOARD_ORIGIN,
  DESKTOP_VERSION,
  dashboardOf,
  dataDirOf,
  launchOnThisMachine,
  machineOf,
  machineStateOf,
  mendRunner,
  removeHome,
  removeService,
  resetMachine,
  seedForgottenPairing,
  seedPairedRunner,
  stopFakeService,
  stubDesktop,
} from './support/runner-app';

// Tillerly whole on this machine (D183–D185): the local stack — the API's real service on a
// PostgreSQL of its own, the API in production with its secrets in the end-to-end tests' keychain —
// and Tillerly Desktop started on it, as a person's installation runs: the API answering as its own
// role, the phase 2's refusals, the person signed in with no password and their machine paired by
// itself, the phase 2's entries hidden; the failed start's screen; and the real Runner the
// application carries, started where the application's folder is all it has.
// Never this machine's own keychain, launchd, ~/.tillerly nor the application's folder.

// The stack's first start makes the cluster and applies every migration.
const STACK_MS = 240_000;
// The application signs in, pairs and installs the Runner's service: a few seconds each.
const PAIRED_MS = 60_000;
// How long a silent Runner waits for its repair in these tests: longer than a pairing takes here.
const REPAIR_AFTER_MS = 6_000;
// The same where a test reads each phase on the page in turn — getting ready, getting ready again, failed —:
// longer than the sign-in and the page's first read take on a loaded machine, so that no phase has passed
// before the page shows it.
const PHASES_READ_AFTER_MS = 15_000;
const CAN_NOT_RUN = 'Tillerly can’t run sessions';
const REPAIRING = 'Tillerly is getting this machine ready again…';
// The sections of Settings that speak of the machine, and what none of them says: the name of what runs the
// sessions, nor a pairing (D205).
const SECTIONS_OF_THE_MACHINE = ['Projects', 'Worktrees', 'Harness', 'This machine'];
const UNSAID = /\brunners?\b|\bpair(ed|ing|s)?\b/i;
// A folder of a build tool the person lets their sessions write, and a value they give a variable.
const CACHE = '/opt/acme/cache';
const VALUE = 'acme-sandbox-e2e-value';
// The headers of Tillerly Desktop's main process (D175): the only client of the local sign-in.
const DESKTOP = {
  'tillerly-client': 'desktop/0.5.1',
  'tillerly-device-name': 'acme-machine',
  'content-type': 'application/json',
} as const;

// The Runner's package, whose version its copy in the application answers.
const RUNNER_PACKAGE_FILE = resolve(ROOT, 'apps', 'runner', 'package.json');
const carriedPackageSchema = z.object({ version: z.string() });

let stack: LocalStack;

const post = (path: string, body: object, headers: Record<string, string> = DESKTOP) =>
  fetch(`${stack.url}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

const codeOf = async (answer: Response): Promise<string> =>
  errorAnswerSchema.parse(await answer.json()).code;

// The desktop sign-in's token the local sign-in answers, as the main process receives it.
const signedInLocally = async (): Promise<string> => {
  const answer = await post('/api/sign-ins/local', { secret: localSecretOf(stack) });
  expect(answer.status).toBe(204);
  return answer.headers.get('tillerly-sign-in-token') ?? '';
};

test.describe('Tillerly on this machine (D184, D185)', () => {
  test.beforeAll(async () => {
    test.setTimeout(STACK_MS);
    stack = await startLocalStack();
  });

  test.afterAll(async () => {
    await stopLocalStack(stack);
  });

  test('Given the API’s service started on its own PostgreSQL, then the API is connected as tillerly_api, which reads and writes rows but cannot drop a table nor run a program; the migrations’ role owns the tables', async () => {
    const connected = await asRole(stack, 'tillerly', async (client) =>
      (
        await client.query<{ usename: string }>(
          "SELECT DISTINCT usename FROM pg_stat_activity WHERE datname = 'tillerly' AND backend_type = 'client backend' AND pid <> pg_backend_pid()",
        )
      ).rows.map((row) => row.usename),
    );
    const owners = await asRole(stack, 'tillerly', async (client) =>
      (
        await client.query<{ tableowner: string }>(
          "SELECT DISTINCT tableowner FROM pg_tables WHERE schemaname = 'public'",
        )
      ).rows.map((row) => row.tableowner),
    );
    const refused = await asRole(stack, 'tillerly_api', async (client) => {
      const users = await client.query<{ count: string }>('SELECT count(*) FROM users');
      const codeOfStatement = (statement: string): Promise<string> =>
        client.query(statement).then(
          () => 'done',
          (error: DatabaseError) => error.code ?? 'unknown',
        );
      return {
        read: users.rowCount,
        drop: await codeOfStatement('DROP TABLE users'),
        alter: await codeOfStatement('ALTER TABLE users ADD COLUMN acme TEXT'),
        program: await codeOfStatement("COPY (SELECT 1) TO PROGRAM 'true'"),
      };
    });

    expect(connected).toEqual(['tillerly_api']);
    expect(owners).toEqual(['tillerly']);
    expect(refused).toEqual({ read: 1, drop: '42501', alter: '42501', program: '42501' });
  });

  test('Given this machine’s API, then a local secret not its own is refused, the sign-in with a password and a registration are the phase 2’s, and the person signed in with the local secret is the system’s user, holding `local` alone, an invitation and a change of password refused to them', async () => {
    const wrong = await post('/api/sign-ins/local', { secret: 'not-this-machine' });
    expect([wrong.status, await codeOf(wrong)]).toEqual([401, LOCAL_SECRET_REFUSED]);

    const password = await post('/api/sign-in', { email: 'ada@acme.example', password: 'x' });
    expect([password.status, await codeOf(password)]).toEqual([403, ONLINE_INSTANCE_REQUIRED]);
    const registration = await post('/api/registrations', {
      email: 'ada@acme.example',
      name: 'Ada',
      password: 'a password long enough',
    });
    expect([registration.status, await codeOf(registration)]).toEqual([
      403,
      ONLINE_INSTANCE_REQUIRED,
    ]);

    const bearer = {
      authorization: `Bearer ${await signedInLocally()}`,
      'tillerly-client': DESKTOP['tillerly-client'],
      'content-type': 'application/json',
    };
    const me = meViewSchema.parse(
      await (await fetch(`${stack.url}/api/me`, { headers: bearer })).json(),
    );
    // The system's user: their name, an email at localhost.
    expect(me.user.email).toMatch(/@localhost$/);
    expect(me.entitlements).toEqual([ENTITLEMENT.local]);
    expect(me.tenants.map((tenant) => tenant.kind)).toEqual(['personal']);

    const accepted = await post(
      '/api/invitations/accept',
      { token: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O' },
      bearer,
    );
    expect([accepted.status, await codeOf(accepted)]).toEqual([403, ONLINE_ENTITLEMENT_REQUIRED]);

    // Their password, which they do not have: the phase 2's — a super admin keeps it.
    const changed = await post(
      '/api/me/password',
      { current: 'none of theirs', password: 'a password long enough' },
      bearer,
    );
    expect([changed.status, await codeOf(changed)]).toEqual([403, ONLINE_ENTITLEMENT_REQUIRED]);
  });

  test('Given this machine’s API on a PostgreSQL born in the machine’s time zone, when a credential is saved, then the instant read through its connector is now: every connection of the API is in UTC (D214)', async () => {
    // The cluster takes this machine's zone (initdb is given none): on a machine in UTC this proves
    // nothing, and time-zone.spec.ts of the API holds the rule on a database fourteen hours from UTC.
    const bearer = {
      authorization: `Bearer ${await signedInLocally()}`,
      'tillerly-client': DESKTOP['tillerly-client'],
      'content-type': 'application/json',
    };
    const me = meViewSchema.parse(
      await (await fetch(`${stack.url}/api/me`, { headers: bearer })).json(),
    );
    const connectors = `${stack.url}/api/tenants/${me.tenants[0].id}/connectors`;
    // Its own server, at an address that refuses at once: the save's check reaches no vendor.
    const created = connectorViewSchema.parse(
      await (
        await post(
          `/api/tenants/${me.tenants[0].id}/connectors`,
          {
            key: 'time-zone',
            name: 'Time zone',
            url: 'http://127.0.0.1:9/mcp',
            authScheme: 'bearer',
          },
          bearer,
        )
      ).json(),
    );
    const saved = await fetch(`${connectors}/${created.id}/credential`, {
      method: 'PUT',
      headers: bearer,
      body: JSON.stringify({ label: 'Time zone', token: 'a-token-of-the-test' }),
    });
    expect(saved.status).toBe(200);

    const read = connectorViewsSchema
      .parse(await (await fetch(connectors, { headers: bearer })).json())
      .find((connector) => connector.id === created.id);
    const savedAt = Date.parse(read?.credential?.updatedAt ?? '');
    expect(Math.abs(savedAt - Date.now())).toBeLessThan(60_000);
  });

  test('Given Tillerly Desktop started on this machine, then it signs the person in by itself — no sign-in page, no cookie, the token in a 0600 file —, pairs the machine by itself with no page of Settings naming a Runner or a pairing, and offers none of the phase 2’s entries: no Work in, Change password nor Sign out, no other machine to pair; the page cannot ask the local sign-in', async () => {
    test.setTimeout(PAIRED_MS * 3);
    const app: ElectronApplication = await launchOnThisMachine(stack.home, stack.keychain);
    try {
      await stubDesktop(app);
      const dashboard = await dashboardOf(app);

      // Starting, then the person's own Work: the main process signed them in.
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/t/**/work`, { timeout: PAIRED_MS });
      expect(dashboard.url()).not.toContain('/sign-in');
      expect(await cookiesOf(app)).toBe(0);
      const signInFile = join(dataDirOf(stack.home), 'runner', 'sign-in.json');
      expect(statSync(signInFile).mode & 0o777).toBe(0o600);
      const kept = readFileSync(signInFile, 'utf8');
      expect(kept).not.toContain(localSecretOf(stack));
      // Kept with the control plane that issued it, the only one it is ever sent to.
      expect(kept).toMatch(/"controlPlane":\s*"http:\/\/127\.0\.0\.1:\d+"/);

      // Paired by itself, on this machine's API.
      const machine = await machineOf(app);
      await expect(machineStateOf(machine)).toHaveText('Ready', { timeout: PAIRED_MS });
      expect(commandsOf(stack.home).map((command) => command.args)).toEqual([
        ['service', 'install'],
      ]);

      // The person's menu: who they are and the theme, none of the phase 2's entries.
      await dashboard.getByRole('button', { name: /^Open the menu of / }).click();
      await expect(dashboard.getByText(/@localhost$/)).toBeVisible();
      await expect(dashboard.getByRole('menuitem', { name: 'Sign out' })).toHaveCount(0);
      await expect(dashboard.getByRole('menuitem', { name: 'Change password' })).toHaveCount(0);
      await expect(dashboard.getByText('Work in')).toHaveCount(0);
      await dashboard.keyboard.press('Escape');

      // Settings › This machine names it: nobody pairs it, revokes it nor runs it (D205) — no Revoke, Stop,
      // Restart nor Pair again —, and no other is offered.
      await expect(
        dashboard.getByText(`${hostname()} · Tillerly ${DESKTOP_VERSION}`),
      ).toBeVisible();
      await expect(dashboard.getByRole('region', { name: 'Pair another machine' })).toHaveCount(0);
      await expect(dashboard.getByRole('button', { name: 'Show the logs' })).toBeVisible();
      await expect(
        dashboard.getByRole('button', { name: /^(Revoke|Stop|Start|Restart|Pair again…)$/ }),
      ).toHaveCount(0);
      // No page names what runs the sessions, nor speaks of a pairing (D205).
      for (const section of SECTIONS_OF_THE_MACHINE) {
        await dashboard
          .getByRole('navigation', { name: 'Settings' })
          .getByRole('link', { name: section, exact: true })
          .click();
        await expect(dashboard.getByRole('heading', { level: 1, name: section })).toBeVisible();
        await expect(dashboard.locator('body')).not.toContainText(UNSAID, { useInnerText: true });
      }
      // Settings lists no team: the phase 2's.
      await expect(dashboard.getByRole('link', { name: 'Teams' })).toHaveCount(0);

      // The page's own local sign-in is nobody's: the secret is the main process's alone.
      expect(
        await dashboard.evaluate(() =>
          fetch('/api/sign-ins/local', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{"secret":"guessed"}',
          }).then((answer) => answer.status),
        ),
      ).toBe(404);
    } finally {
      await app.close();
      stopFakeService(stack.home);
    }
  });

  test('Given a Runner that ends as it starts, when Tillerly Desktop runs, then it repairs it once, saying it is getting the machine ready again, then says that Tillerly can’t run sessions and why, with the logs; mended, Try again gets the machine ready — nothing asked of the person (D205)', async () => {
    test.setTimeout(PAIRED_MS * 3);
    resetMachine(stack.home);
    breakRunner(stack.home);
    const app = await launchOnThisMachine(stack.home, stack.keychain, PHASES_READ_AFTER_MS);
    try {
      await stubDesktop(app);
      const machine = await machineOf(app);
      const state = machineStateOf(machine);

      await expect(state).toContainText('Getting ready…');
      await expect(state).toHaveText(REPAIRING, { timeout: PAIRED_MS });
      await expect(state).toHaveText(CAN_NOT_RUN, { timeout: PAIRED_MS });
      await expect(
        machine.getByText(
          'What runs them on this machine stops as soon as it starts. The logs say why.',
        ),
      ).toBeVisible();
      // Paired, then repaired once: its service written again and started.
      expect(commandsOf(stack.home).map((command) => command.args)).toEqual([
        ['service', 'install'],
        ['service', 'env'],
        ['service', 'start'],
      ]);
      // Beside Try again, and on their own row.
      await expect(machine.getByRole('button', { name: 'Show the logs' })).toHaveCount(2);

      mendRunner(stack.home);
      await machine.getByRole('button', { name: 'Try again' }).click();

      await expect(state).toHaveText('Ready', { timeout: PAIRED_MS });
      // The pairing this machine had with its API, replaced: no question about another machine.
      expect(await askedBy(app)).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(stack.home);
    }
  });

  test('Given a machine paired whose service is gone, when Tillerly Desktop runs, then it installs it again by itself and the machine is ready: nothing to press (D205)', async () => {
    test.setTimeout(PAIRED_MS * 2);
    resetMachine(stack.home);
    seedPairedRunner(stack.home, stack.url);
    removeService(stack.home);
    const app = await launchOnThisMachine(stack.home, stack.keychain, REPAIR_AFTER_MS);
    try {
      await stubDesktop(app);
      const state = machineStateOf(await machineOf(app));

      await expect(state).toContainText('Getting ready…');
      await expect(state).toHaveText('Ready', { timeout: PAIRED_MS });
      expect(commandsOf(stack.home).map((command) => command.args)).toEqual([
        ['service', 'install'],
      ]);
    } finally {
      await app.close();
      stopFakeService(stack.home);
    }
  });

  test('Given a machine whose pairing was forgotten, when Tillerly Desktop runs, then it pairs it again by itself, and its page says that what it had confirmed is asked again (D160, D205)', async () => {
    test.setTimeout(PAIRED_MS * 2);
    resetMachine(stack.home);
    seedForgottenPairing(stack.home);
    const app = await launchOnThisMachine(stack.home, stack.keychain);
    try {
      await stubDesktop(app);
      const machine = await machineOf(app);

      await expect(machineStateOf(machine)).toHaveText('Ready', { timeout: PAIRED_MS });
      await expect(
        machine
          .getByRole('region', { name: 'Confirmed commands' })
          .getByText('Tillerly set this machine up again', { exact: false }),
      ).toBeVisible();
      expect(await askedBy(app)).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(stack.home);
    }
  });

  test('Given this machine’s settings, when its person changes them on its page, then each goes through the Runner’s own command; what opens the sandbox wider, and a variable, only once confirmed in the application’s dialog, naming it — never a variable’s value (D206); a folder it does not take says why, the home never one (D227)', async () => {
    test.setTimeout(PAIRED_MS * 2);
    resetMachine(stack.home);
    const app = await launchOnThisMachine(stack.home, stack.keychain);
    try {
      await stubDesktop(app);
      const machine = await machineOf(app);
      await expect(machineStateOf(machine)).toHaveText('Ready', { timeout: PAIRED_MS });
      // The person on their own: the notifications are this machine's.
      await expect(
        machine
          .getByRole('region', { name: 'Notifications' })
          .getByText('What this machine tells you.'),
      ).toBeVisible();
      const sandbox = machine.getByRole('region', { name: 'Sandbox' });
      await sandbox.getByRole('button', { name: /^0 folders they may write/ }).click();
      const written = sandbox.getByRole('region', { name: 'Folders they may write' });
      const path = written.getByRole('textbox');
      const addFolder = written.getByRole('button', { name: 'Add', exact: true });

      // The home or the root whole, or a path from nowhere, says why under its field (D227).
      for (const whole of ['~', '~/', '/']) {
        await path.fill(whole);
        await expect(
          written.getByText('Add a folder inside your home, never your home itself.'),
        ).toBeVisible();
        await expect(addFolder).toBeDisabled();
      }
      await path.fill('cache/acme');
      await expect(
        written.getByText('Write the whole path: from /, or from your home as ~/folder.'),
      ).toBeVisible();
      await expect(written.getByText('never your home itself')).toBeHidden();
      await expect(addFolder).toBeDisabled();

      // Not confirmed: nothing is changed, and what was typed stays.
      await answerQuestions(app, false);
      await path.fill(CACHE);
      await expect(written.getByText('Write the whole path')).toBeHidden();
      await addFolder.click();
      await expect(written.getByText('Nothing was changed.')).toBeVisible();
      await expect(path).toHaveValue(CACHE);
      expect(commandsOf(stack.home).map(({ args }) => args)).toEqual([['service', 'install']]);

      await answerQuestions(app, true);
      await addFolder.click();
      await expect(written.getByText(CACHE, { exact: true })).toBeVisible();
      await written.getByRole('button', { name: `Remove ${CACHE}` }).click();
      await expect(written.getByText('None added.')).toBeVisible();

      // A variable: its name in the settings, its value in the service, which starts again.
      const variables = machine.getByRole('region', { name: 'Variables' });
      await variables.getByRole('button', { name: 'Add variable' }).click();
      const dialog = machine.getByRole('dialog', { name: 'Add a variable' });
      // A name the page may not set says why: Tillerly's own, or one that changes how a command starts.
      const adding = dialog.getByRole('button', { name: 'Add', exact: true });
      await dialog.getByLabel('Value').fill(VALUE);
      await dialog.getByLabel('Name').fill('PATH');
      await expect(
        dialog.getByText('Tillerly sets this one itself: choose another name.'),
      ).toBeVisible();
      await expect(adding).toBeDisabled();
      await dialog.getByLabel('Name').fill('NODE_OPTIONS');
      await expect(
        dialog.getByText(
          'It changes how each command of your sessions starts: choose another name.',
        ),
      ).toBeVisible();
      await expect(dialog.getByText('Tillerly sets this one itself')).toBeHidden();
      await expect(adding).toBeDisabled();
      // A shell's start file runs before each command too (D225).
      await dialog.getByLabel('Name').fill('BASH_ENV');
      await expect(
        dialog.getByText(
          'It changes how each command of your sessions starts: choose another name.',
        ),
      ).toBeVisible();
      await expect(adding).toBeDisabled();
      await dialog.getByLabel('Name').fill('GCP_PROJECT');
      await adding.click();
      await expect(dialog).toBeHidden();
      await expect(variables.getByText('GCP_PROJECT', { exact: true })).toBeVisible();
      await expect(machineStateOf(machine)).toHaveText('Ready');

      expect(commandsOf(stack.home).slice(1)).toEqual([
        { args: ['config', 'cache', 'add', CACHE], given: [] },
        { args: ['config', 'cache', 'remove', CACHE], given: [] },
        { args: ['config', 'variable', 'add', 'GCP_PROJECT'], given: [] },
        { args: ['service', 'env', '--set', 'GCP_PROJECT'], given: ['GCP_PROJECT'] },
      ]);
      const asked = await askedBy(app);
      expect(asked.map(({ title }) => title)).toEqual([
        `Let your sessions write in ${CACHE}?`,
        `Let your sessions write in ${CACHE}?`,
        'Give GCP_PROJECT to your sessions?',
      ]);
      expect(JSON.stringify(asked)).not.toContain(VALUE);
      expect(await machine.content()).not.toContain(VALUE);
    } finally {
      await app.close();
      stopFakeService(stack.home);
    }
  });

  test('Given a local secret that is not this machine’s, when Tillerly Desktop starts, then its window says it could not sign the person in, with the refusal’s first line — no sign-in page —; the right secret back, Try again signs them in on their Work', async () => {
    test.setTimeout(PAIRED_MS * 2);
    const keychain = join(stack.home, 'keychain-not-this-machine.json');
    writeFileSync(keychain, JSON.stringify({ 'local-secret': 'not-this-machine' }), {
      mode: 0o600,
    });
    // No token kept by the case before: the application must sign in.
    rmSync(join(dataDirOf(stack.home), 'runner', 'sign-in.json'), { force: true });
    const app = await launchOnThisMachine(stack.home, keychain);
    try {
      await stubDesktop(app);
      const dashboard = await dashboardOf(app);

      await expect(
        dashboard.getByRole('heading', { name: 'Tillerly could not sign you in on this machine' }),
      ).toBeVisible({ timeout: PAIRED_MS });
      await expect(dashboard.getByText(/answered 401 LOCAL_SECRET_REFUSED/)).toBeVisible();
      expect(dashboard.url()).not.toContain('/sign-in');
      // The video loses this screen (Try again follows at once): its end state is kept for the review.
      await dashboard.screenshot({ path: test.info().outputPath('sign-in-refused.png') });

      writeFileSync(keychain, JSON.stringify({ 'local-secret': localSecretOf(stack) }), {
        mode: 0o600,
      });
      await dashboard.getByRole('button', { name: 'Try again' }).click();
      await dashboard.waitForURL(`${DASHBOARD_ORIGIN}/t/**/work`, { timeout: PAIRED_MS });
    } finally {
      await app.close();
      stopFakeService(stack.home);
    }
  });
});

test.describe('The start waiting for the system’s keychain', () => {
  test('Given this machine’s API waiting for the system’s keychain, locked, when Tillerly Desktop starts, then its window says so and how to unlock it, with nothing to press; the keychain unlocked, the window says Tillerly starts, nothing asked of the service', async () => {
    const waiting = waitingMachine('Secret Service: unlock prompt was dismissed');
    const app = await launchOnThisMachine(waiting.home, join(waiting.home, 'keychain.json'));
    try {
      const dashboard = await dashboardOf(app);

      await expect(
        dashboard.getByRole('heading', { name: 'Waiting for your keychain' }),
      ).toBeVisible();
      await expect(
        dashboard.getByText(
          'Unlock it — signing in to your desktop usually does — and Tillerly goes on by itself.',
          { exact: false },
        ),
      ).toBeVisible();
      await expect(dashboard.getByRole('button')).toHaveCount(0);

      waiting.unlock();

      await expect(dashboard.getByRole('heading', { name: 'Starting Tillerly…' })).toBeVisible();
      expect(commandsOf(waiting.home)).toEqual([]);
    } finally {
      await app.close();
      stopFakeService(waiting.home);
      removeHome(waiting.home);
    }
  });
});

test.describe('The failed start’s screen', () => {
  test('Given a migration that failed, a copy kept, when Tillerly Desktop starts, then its window says the data is safe, what failed and the copy; Show the copy shows it; How tells the two steps; Try again starts the API’s service again, and the window says Tillerly starts', async () => {
    const failed = failedMachine({
      kind: 'migration',
      firstLine:
        'Migration 20261205000000_acme failed: ERROR: column "acme" of relation "runs" does not exist',
      copy: '2026-12-05-1012',
    });
    const app = await launchOnThisMachine(failed.home, join(failed.home, 'keychain.json'));
    try {
      await stubDesktop(app);
      await app.evaluate(({ shell }) => {
        const kept = globalThis as unknown as { shown: string[] };
        kept.shown = [];
        shell.showItemInFolder = (path: string) => {
          kept.shown.push(path);
        };
      });
      const dashboard = await dashboardOf(app);

      await expect(
        dashboard.getByRole('heading', { name: 'Tillerly could not update its database' }),
      ).toBeVisible();
      await expect(
        dashboard.getByText('Your data is safe: a copy from before the update was kept.'),
      ).toBeVisible();
      await expect(dashboard.getByText(/Migration 20261205000000_acme failed/)).toBeVisible();
      await expect(dashboard.getByText(failed.copy ?? '')).toBeVisible();

      await dashboard.getByRole('button', { name: 'Show the copy' }).click();
      await expect
        .poll(() => app.evaluate(() => (globalThis as unknown as { shown: string[] }).shown))
        .toEqual([failed.copy]);

      await dashboard.getByRole('button', { name: 'How', exact: true }).click();
      await expect(
        dashboard.getByText('Install the version of Tillerly you had before this one.'),
      ).toBeVisible();

      await dashboard.getByRole('button', { name: 'Try again' }).click();
      await expect(dashboard.getByRole('heading', { name: 'Starting Tillerly…' })).toBeVisible();
      await expect
        .poll(() => commandsOf(failed.home).map((command) => command.args))
        .toEqual([['api', 'start']]);
      expect(existsSync(join(dataDirOf(failed.home), 'api', 'start-failure.json'))).toBe(false);
    } finally {
      await app.close();
      stopFakeService(failed.home);
      removeHome(failed.home);
    }
  });
});

test.describe('The Runner the application carries (D200)', () => {
  test('Given the application’s own copy of the Runner, away from this repository, when it is asked its version and started by its service on a machine never paired, then it answers its package’s version, and starts, says Tillerly Desktop pairs it and ends well, so that its service leaves it stopped', () => {
    const { version } = carriedPackageSchema.parse(
      JSON.parse(readFileSync(RUNNER_PACKAGE_FILE, 'utf8')),
    );

    expect(runCarriedRunner(['--version'])).toEqual({ code: 0, output: `${version}\n` });

    const started = runCarriedRunner(['--service']);
    expect(started.output).toContain('Runner started');
    expect(started.output).toContain('Tillerly Desktop pairs it');
    expect(started.code).toBe(0);
  });
});

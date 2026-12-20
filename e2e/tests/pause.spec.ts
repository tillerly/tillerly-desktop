import { expect, test } from './support/answers';
import { forgetDeveloperRunner, seedDeveloperRunner } from './support/runners';
import {
  cancelDevelopersQueuedSessions,
  DISPATCH_PASS_MS,
  MACHINE_PAUSED,
  RUNNER_WAIT,
  seedRunningSession,
  sessionStatusOf,
  sessionWaitOf,
} from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type { PlanRow } from './support/support.interface';

// Pause, Resume and Stop now in the browser (D204): the member pauses from the sidebar, a session they
// start then is queued and says their machine is paused, with Resume on every page; resumed, it waits
// for the machine as before; Stop now, asked first, ends the session running and pauses. The stack
// runs no Runner: a machine seeded, offline, is what there is to pause.

// Longer than the alerts take to be read again (the dashboard's SLOW_MS, 15 s).
const ALERTS_READ_AGAIN_MS = 20_000;
const MACHINE = 'acme-macbook';
const REPOSITORY = 'acme/service-54';
const RUNNING_SESSION = 'e2e-pause-running';
const PAUSE_MENU = 'Pause or resume your sessions';

test.describe('The member’s sessions paused and resumed (D204)', () => {
  test.beforeEach(async () => {
    await cancelDevelopersQueuedSessions();
    await seedDeveloperRunner({ name: MACHINE, version: '0.1.0', protocolVersion: 2 });
  });

  test.afterEach(async ({ page }) => {
    // Whatever the test left: the other specs' sessions wait for the machine, never for a pause.
    await new StackApi(page).write('PUT', '/me/pause', { sessions: 'start' });
    await cancelDevelopersQueuedSessions();
    await forgetDeveloperRunner();
  });

  test('Given a member who pauses from the sidebar, when they start a session, then it is queued saying their machine is paused, with Resume above the page; resumed from there, it waits for the machine as before', async ({
    page,
  }) => {
    test.setTimeout(DISPATCH_PASS_MS * 4);
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    await page.goto('/plans');
    const machine = page.getByRole('link', { name: 'Machine offline' });
    await expect(machine).toBeVisible();

    await page.getByRole('button', { name: PAUSE_MENU }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Pause']);
    await page.getByRole('menuitem', { name: 'Pause' }).click();
    await expect(page.getByRole('link', { name: 'Paused' })).toBeVisible();
    await expect(machine).toHaveCount(0);

    // A session the member starts themselves is held too.
    const plan = await api.create<PlanRow>('/plans', {
      title: 'Group the exports by month',
      projectIds: [project.id],
      brief: 'A session started while its member paused.',
    });
    await page.goto(`/runs/${plan.activeRun?.id}`);
    await expect(sessionWaitOf(page, MACHINE_PAUSED)).toBeVisible();
    const paused = page.getByRole('alert').filter({ hasText: 'Your machine is paused' });
    await expect(paused).toContainText('1 session waits until you resume it', {
      timeout: ALERTS_READ_AGAIN_MS,
    });

    await paused.getByRole('button', { name: 'Resume' }).click();
    await expect(paused).toHaveCount(0);
    await expect(machine).toBeVisible();
    await expect(sessionWaitOf(page, RUNNER_WAIT)).toBeVisible({ timeout: DISPATCH_PASS_MS });
  });

  test('Given a session running, when the member asks Stop now on Settings › This machine, then it is asked first, naming what stops; confirmed, the session ends cancelled and their sessions are paused; with nothing running, Resume and Pause are plain buttons there', async ({
    page,
  }) => {
    await signIn(page);
    await seedRunningSession({ id: RUNNING_SESSION, runToken: 'e2e-pause-run-token' });
    await page.goto('/settings/runner');
    const main = page.getByRole('main');

    await main.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Pause', 'Stop now…']);
    await page.getByRole('menuitem', { name: 'Stop now…' }).click();
    const asked = page.getByRole('alertdialog', { name: 'Stop your sessions now?' });
    await expect(asked).toContainText('The session running stops.');
    expect(await sessionStatusOf(RUNNING_SESSION)).toBe('running');
    await asked.getByRole('button', { name: 'Stop now' }).click();

    await expect.poll(() => sessionStatusOf(RUNNING_SESSION)).toBe('cancelled');

    // Nothing runs now: the one choice left is a plain button, never a menu of one item.
    const resume = main.getByRole('button', { name: 'Resume' });
    await expect(resume).toBeVisible();
    await resume.click();
    await expect(page.getByRole('menuitem')).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Pause' })).toBeVisible();
  });
});

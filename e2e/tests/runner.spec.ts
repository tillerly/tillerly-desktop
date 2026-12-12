import { expect, test } from './support/answers';
import { seedBuilderTicket } from './support/builder';
import { FakeRunner, forgetDeveloperRunner } from './support/runners';
import { cancelDevelopersQueuedSessions } from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type { ListedWorktreeRow, PlanRow } from './support/support.interface';
import { inATenantUrl } from './support/tenant-pages';

// Settings › Runner in the browser, against a FakeRunner speaking the protocol (D75, D84): a member
// pairs a Runner from the link it printed — no command of npm offered (D187) —, the alerts and the
// sidebar say it is connecting, its slots name the queued session, and a worktree it listed opens
// beside them with what is not pushed, Pair another machine under it, and its ticket in the
// Builder.

// A command of npm, which no page gives since the Runner reaches a person only inside Tillerly
// Desktop (D187).
const NPM = /npm i -g|npx -y/;

// The plan whose planner's session waits for the Runner: a plan's own words, which its slot shows
// (a title worded as an instruction read, in the videos, as one of the page's).
const PLAN_TITLE = 'Stream large exports in pages';

// A repository no other spec imports: the Builder ticket of the worktree is put on its project.
const REPOSITORY = 'acme/service-47';

// Longer than the alerts take to be read again (the dashboard's SLOW_MS, 15 s).
const ALERTS_READ_AGAIN_MS = 20_000;
const KEY = 'ACME-301';

// The worktree of that ticket in slot 1's folder, of the project's clone — its remote the project's: a
// worktree of no project would be kept by any session of the member's another spec left —, with
// changes not committed and a commit not pushed.
const worktreeOf = (remoteUrl: string | null): ListedWorktreeRow => ({
  id: 'a1b2c3d4e5f60718',
  layout: 'slot',
  path: `/Users/developer/projects/service-47.tickets/slot-1/${KEY}`,
  folder: KEY,
  slot: 1,
  clone: '/Users/developer/projects/service-47',
  repository: 'service-47',
  remoteUrl,
  branch: `feat/${KEY}`,
  changedAt: new Date(Date.now() - 2 * 60 * 60_000).toISOString(),
  uncommitted: true,
  notPushed: 1,
  unread: null,
});

// Settings › Runner: a Runner paired from the page, its slots, and a worktree it listed, shown
// beside them and opened in the Builder. The stack runs no Runner: FakeRunner speaks its protocol.
test.describe('Settings › Runner: the Runner paired, its slots and its worktrees (D75, D84)', () => {
  let runner: FakeRunner;

  test.beforeEach(async () => {
    // The alerts read only this spec's session: none another spec left waiting for a Runner.
    await cancelDevelopersQueuedSessions();
    await forgetDeveloperRunner();
    runner = await FakeRunner.start();
  });

  test.afterEach(async () => {
    await runner.stop();
    await forgetDeveloperRunner();
  });

  test('Given a Runner asking with its code, when the member pairs it from its link and it lists the worktree of a Builder ticket, then the page shows it connecting with its slots, the worktree’s row, and its detail says what is not pushed and opens the ticket', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    const ticketId = await seedBuilderTicket({
      key: KEY,
      summary: 'Stream the export for large accounts',
      projectId: project.id,
      status: 'active',
      planId: null,
      steps: {},
    });
    // A session of the member's queued — a plan's planner —: it waits for their Runner, and the
    // alerts say why.
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    const plan = await api.create<PlanRow>('/plans', {
      title: PLAN_TITLE,
      projectIds: [project.id],
      brief: 'A session that waits for a Runner.',
    });
    const asked = await runner.askToPair('e2e-laptop');

    await page.goto(`/settings/runner?code=${asked.code}`);
    // The alerts above the page, read again every 15 s.
    const notPaired = page.getByRole('alert').filter({ hasText: /has no Runner paired/ });
    await expect(notPaired).toBeVisible({ timeout: ALERTS_READ_AGAIN_MS });
    await expect(page.getByText('Runner named “e2e-laptop”')).toBeVisible();
    // In a browser the page says Tillerly Desktop pairs a machine, and gives no command of npm (D187).
    await expect(
      page.getByText(
        'On the machine your sessions should run on, open Tillerly Desktop and sign in: it pairs that machine by itself.',
      ),
    ).toBeVisible();
    await expect(page.getByText(NPM)).toHaveCount(0);
    // The sidebar's line of the Runner: its bot, and on its corner the glyph of a state the bot is not
    // at work in — none paired yet, the dashed ring.
    const none = page.getByRole('link', { name: 'No Runner paired' });
    await expect(none.locator('svg.lucide-bot')).toBeVisible();
    await expect(none.locator('[data-glyph]')).toHaveAttribute('data-glyph', 'unset');
    await page.getByRole('button', { name: 'Pair this Runner' }).click();
    await expect(page.getByRole('heading', { name: 'e2e-laptop' })).toBeVisible();
    await expect(page.getByText(/^Connecting · paired /)).toBeVisible();
    // Paired and not connected yet: the turning arc on the bot.
    const connecting = page.getByRole('link', { name: 'Runner connecting' });
    await expect(connecting.locator('[data-glyph]')).toHaveAttribute('data-glyph', 'running');
    // The pairing reads again why the session waits (D150), and the alert says the Runner's state
    // now: within its minute of connecting, the same state as the page and the sidebar — connecting,
    // never offline beside it. The stack runs no Runner, so the spec reaches this state alone: offline
    // comes a minute after the pairing, which RunnerWaitUtils' units prove at 59 s and 61 s.
    const waiting = page.getByRole('alert').filter({ hasText: /Runner \(e2e-laptop\)/ });
    await expect(waiting).toContainText(/Runner \(e2e-laptop\) is connecting/, {
      timeout: ALERTS_READ_AGAIN_MS,
    });
    await expect(waiting).not.toContainText('offline');
    await expect(notPaired).toHaveCount(0, { timeout: ALERTS_READ_AGAIN_MS });
    await runner.claim(asked);
    // Its clone made on Bitbucket's SSH endpoint on port 443: the project's repository all the same,
    // read by the one parser of a remote (D164).
    const worktree = worktreeOf(`ssh://git@altssh.bitbucket.org:443/${REPOSITORY}.git`);
    await runner.listWorktrees([worktree]);

    const main = page.getByRole('main');
    await expect(main.getByText('Resolvers busy')).toBeVisible();
    const slots = main.getByRole('region', { name: 'Slots' });
    await expect(slots.getByText('Resolver 1', { exact: true })).toBeVisible();
    // The planner's slot names the plan its session is queued for, by its title.
    await expect(slots).toContainText(`${PLAN_TITLE} · queued`);
    const row = main.getByRole('link', { name: /service-47\.tickets\/slot-1\/ACME-301/ });
    await expect(row).toContainText('Changed', { timeout: 20_000 });
    await row.click();

    await expect(page).toHaveURL(inATenantUrl(`/settings/runner/worktrees/${worktree.id}`));
    const detail = page.getByRole('complementary', { name: 'Details' });
    await expect(detail.getByText(`Worktree · ${KEY}`)).toBeVisible();
    // Of the project, by its clone's remote: no session of another project keeps it.
    await expect(
      detail.getByText('Project', { exact: true }).locator('xpath=following-sibling::dd[1]'),
    ).toHaveText(project.name);
    await expect(detail).toContainText('Changes not committed · 1 commit not pushed');
    await expect(
      detail.getByText('Its changes not committed and its commit not pushed are lost.'),
    ).toBeVisible();
    // A Runner connecting cannot be asked to delete it.
    await expect(detail.getByRole('button', { name: 'Delete the worktree' })).toBeDisabled();
    // Under the worktree chosen, the way to pair another machine is a row: the worktree keeps the
    // pane, and the row opens the steps on a click.
    const pairAnother = detail.getByRole('region', { name: 'Pair another machine' });
    await expect(pairAnother).toBeVisible();
    await expect(pairAnother.getByLabel('Code')).toBeHidden();
    await expect(detail.getByRole('link', { name: 'Open the ticket' })).toBeInViewport();
    await pairAnother.getByRole('button', { name: 'Pair another machine' }).click();
    await expect(pairAnother.getByLabel('Code')).toBeVisible();
    await expect(
      pairAnother.getByText(
        'On the other machine, open Tillerly Desktop and sign in: it pairs that machine by itself.',
      ),
    ).toBeVisible();
    await expect(pairAnother.getByText(NPM)).toHaveCount(0);
    await detail.getByRole('link', { name: 'Open the ticket' }).click();

    await expect(page).toHaveURL(inATenantUrl(`/builder/${ticketId}`));
    await api.write('POST', `/runs/${plan.activeRun?.id}/cancel`, {});
  });
});

import { expect, test } from './support/answers';
import { blocksOf } from './support/runs';
import { signIn, StackApi } from './support/stack-api';
import type { PlanRow } from './support/support.interface';
import { inATenant } from './support/tenant-pages';

// A session's page, opened on a planner's turn that waits for a Runner: its header leading to its
// plan and its glyph, the plan's sessions in the sidebar, why it waits told once, its log's filter
// in the URL, its details beside it, and Cancel, which asks first.

// A repository no other spec imports: the plan of this test is on its project.
const REPOSITORY = 'acme/service-53';

// A session's page: the sessions beside it in the sidebar, its header, its log filtered, its
// details beside it, and Stop that asks first.
test.describe('The run page: the sessions of a plan, the log, the details and Cancel', () => {
  test('Given a plan whose planner’s turn waits for a Runner, when the member opens the session, then its header leads to Plans and its plan and marks its state by a glyph, the sidebar lists the plan’s sessions with it marked, the wait is told to the outbox once by its code and never by its reason, the log’s filter is in the URL, and Cancel asks before it cancels; on a narrow window its details open in a sheet', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });
    const title = `Refunds in the ledger ${Date.now()}`;
    const plan = await api.create<PlanRow>('/plans', {
      title,
      projectIds: [project.id],
      brief: 'When an invoice is refunded, write the refund in the ledger.',
    });
    const sessionId = plan.activeRun?.id ?? '';

    await page.goto(`/runs/${sessionId}`);

    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toContainText(`Plans/${title}/Planner`);
    await expect(heading.getByRole('link', { name: title })).toHaveAttribute(
      'href',
      inATenant(`/plans/${plan.id}`),
    );
    const sessions = page.getByRole('navigation', { name: 'Sessions' });
    await expect(sessions.getByText(`Sessions of ${title}`)).toBeVisible();
    await expect(sessions.getByRole('link', { name: /Planner/ })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // The header's badge is marked by the glyph of what the state tells (D139), never by a colour:
    // queued, a wait — on somebody else, or on the member while what blocks it lasts.
    const status = page.locator('header [data-tone]');
    await expect(status.locator('[data-glyph]')).toHaveAttribute(
      'data-glyph',
      /^(waiting|needs-you)$/,
    );

    // Why it waits went to the outbox once, as RunBlocked, by the code of where the member's Runner
    // is — never by its reason, which names them (D150) —, however many passes of the dispatch read it.
    await expect
      .poll(() => blocksOf(sessionId))
      .toEqual([
        { code: expect.stringMatching(/^runner_(offline|not_paired)$/), withReason: false },
      ]);

    // Queued, no line yet: the filter says each kind holds none, and keeps its choice in the URL.
    await page.getByRole('radio', { name: /^Tool calls/ }).click();
    await expect(page).toHaveURL(/\?lines=tools$/);

    // The details beside the log: queued by hand, its cost so far.
    const details = page.getByRole('complementary', { name: 'Session' });
    await expect(details.getByText('Trigger')).toBeVisible();
    await expect(details.getByText('Cost so far')).toBeVisible();

    // Cancel asks first; kept, nothing changes; confirmed, the session is cancelled.
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Cancel this session?' });
    await confirm.getByRole('button', { name: 'Keep it' }).click();
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await confirm.getByRole('button', { name: 'Cancel session' }).click();
    await expect(page.getByText('Cancelled').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
    // Cancelled has nothing to say: its words alone, no glyph.
    await expect(status).toHaveText('Cancelled');
    await expect(status.locator('[data-glyph]')).toHaveCount(0);

    // Under 1,100 px the details are a sheet that Details opens.
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByRole('dialog', { name: 'Session' }).getByText('Trigger')).toBeVisible();
  });
});

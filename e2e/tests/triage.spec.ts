import { randomUUID } from 'node:crypto';
import { expect, test } from './support/answers';
import { signIn, StackApi } from './support/stack-api';
import type { ProjectRow } from './support/support.interface';
import {
  logsOnDatadog,
  neverChecked,
  pastTriagesOf,
  scheduledEarlier,
  seedTriage,
  TRIAGE,
} from './support/triage';
import {
  DISPATCH_PASS_MS,
  disabledProjectWaitOf,
  RUNNER_WAIT,
  sessionWaitOf,
} from './support/runs';
import { inATenant } from './support/tenant-pages';

// Triage: a project's schedule saved as it is chosen, a triage's bugs with Start, the window from
// the row's menu, New triage queuing one that cannot be deleted while it waits — its session waiting
// for a Runner once its target is built, or for its project once disabled (D193) —, and an ended
// triage deleted after asking.

// A repository no other spec imports: the triages of this test are on its project.
const REPOSITORY = 'acme/service-57';

// Triage: the projects with the member's schedule of each, the triages run in the sidebar,
// the one chosen beside them with its bugs and Delete, and New triage.
test.describe('Triage: the schedule of a project, a triage’s bugs, Delete and New triage', () => {
  test('Given a project whose logs Datadog reads and a triage that filed two bugs, when the member opens Triage, then the triage shows its bugs with Start, the schedule saves as it is chosen, the window from the row’s menu, New triage queues one that has filed no bug yet and cannot be deleted while it waits — cancelled, no session of the day —, and the ended one is deleted after asking', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [imported] = await api.importRepositories([REPOSITORY]);
    await api.write('PATCH', `/projects/${imported.id}`, {
      enabled: true,
      triage: { everyHours: null, maxWindowHours: 24 },
    });
    await logsOnDatadog(api, imported.id);
    await neverChecked('datadog');
    // Where a triage files its bugs: without it, its session waits for the connector (D193).
    await api.ticketsOnJira(imported.id, 'ACME');
    const triageId = randomUUID();
    await seedTriage({ id: triageId, projectId: imported.id, bugs: ['ACME-571', 'ACME-572'] });
    // Its schedule on, every 4 h, from before: turned on here, it would be due at once, and the
    // scheduler's pass would queue a triage that New triage is then refused beside.
    await scheduledEarlier(imported.id, 4);

    await page.goto(`${TRIAGE}/${triageId}`);

    // The triage chosen, beside the projects: its bugs, each with Start, its cost, its session.
    const detail = page.getByRole('complementary', { name: 'Triage' });
    await expect(detail.getByRole('heading', { name: `Triage of ${imported.name}` })).toBeVisible();
    const bugs = detail.getByRole('region', { name: /^2 bugs filed/ });
    await expect(bugs.getByRole('button', { name: 'Start ACME-571' })).toBeVisible();
    await expect(bugs.getByRole('button', { name: 'Start ACME-572' })).toBeVisible();
    await expect(detail.getByText('$1.12')).toBeVisible();
    await expect(detail.getByRole('link', { name: 'Open the session' })).toHaveAttribute(
      'href',
      inATenant(`/runs/${triageId}`),
    );
    const sidebar = pastTriagesOf(page);
    const ended = sidebar
      .getByRole('link', { name: new RegExp(`${imported.name}.*2 bugs filed`) })
      .first();
    await expect(ended).toHaveAttribute('data-active', 'true');
    // Its check at its own 9 px, on the middle of the row's first line: the sidebar's buttons size
    // every icon they hold, and centre what they hold on both lines.
    const check = await ended.locator('[data-glyph="done"] svg').boundingBox();
    const title = await ended.getByText(imported.name, { exact: true }).boundingBox();
    expect(check?.width).toBe(9);
    expect(
      Math.abs(
        (check?.y ?? 0) + (check?.height ?? 0) / 2 - (title?.y ?? 0) - (title?.height ?? 0) / 2,
      ),
    ).toBeLessThanOrEqual(1);

    // The project's row: its Logs connector, never checked, said so beside its name (D232); its
    // schedule saved as it is chosen.
    const row = page.getByRole('listitem', { name: imported.name });
    await expect(row.getByText('Logs · Datadog not checked yet', { exact: true })).toBeVisible();
    await expect(row.getByRole('radio', { name: '4 h', exact: true })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await row.getByRole('radio', { name: '12 h' }).click();
    await expect(row.getByRole('radio', { name: '12 h' })).toHaveAttribute('aria-checked', 'true');
    await expect
      .poll(async () => {
        const projects = await api.get<ProjectRow[]>('/projects');
        return projects.find((project) => project.id === imported.id)?.triage.everyHours;
      })
      .toBe(12);
    await row.getByRole('radio', { name: 'Off' }).click();
    await expect(row.getByRole('radio', { name: 'Off' })).toHaveAttribute('aria-checked', 'true');

    // How far back it reads, from the row's menu.
    await row.getByRole('button', { name: `Actions for ${imported.name}` }).click();
    await page.getByRole('menuitem', { name: 'Reads back at most…' }).click();
    const window = page.getByRole('dialog', { name: `How far back ${imported.name} is read` });
    await window.getByRole('combobox', { name: 'Reads back at most' }).selectOption('48');
    await window.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(`How far back ${imported.name} is read saved`)).toBeVisible();

    // The sessions of the day Settings › Harness counts, before one is queued.
    const { runsToday } = await api.get<{ runsToday: number }>('/runs/costs');
    // New triage, at the foot of the sidebar: queued, it waits for a Runner, and Delete waits for it.
    await sidebar.getByRole('button', { name: 'New triage' }).click();
    const dialog = page.getByRole('dialog', { name: 'New triage' });
    await dialog.getByRole('combobox', { name: 'Project' }).selectOption({ label: imported.name });
    await dialog.getByRole('button', { name: 'Run' }).click();
    await expect(page.getByText(`Triage of ${imported.name} queued`)).toBeVisible();
    // Its row says it waits, as the list beside it does — never running before a Runner took it.
    await expect(row.getByRole('link', { name: /^Queued · / })).toBeVisible();
    const queued = sidebar.getByRole('link', { name: /Now · queued/ }).first();
    await queued.click();
    await expect(detail.getByRole('button', { name: 'Delete this triage' })).toBeDisabled();
    await expect(detail.getByText('Stop or cancel it on its session to delete it.')).toBeVisible();
    // Not run yet, it has filed nothing yet — never "No bug filed", which only an ended one says.
    await expect(detail.getByRole('region', { name: 'No bug filed yet' })).toBeVisible();
    const queuedId = (await queued.getAttribute('href'))?.split('/').at(-1) ?? '';
    // Its session waits for its member's Runner: its target — the project's rules, what a triage reads,
    // its repository, its prompt — was built (D193). Disabled, its project's rule is why it waits.
    await page.goto(`/runs/${queuedId}`);
    await expect(sessionWaitOf(page, RUNNER_WAIT)).toBeVisible();
    await api.write('PATCH', `/projects/${imported.id}`, { enabled: false });
    await expect(sessionWaitOf(page, disabledProjectWaitOf(imported.name))).toBeVisible({
      timeout: DISPATCH_PASS_MS,
    });
    await api.write('POST', `/runs/${queuedId}/cancel`, {});
    // Cancelled before it started, it never ran: Settings › Harness counts no session more today.
    await page.goto('/settings/harness');
    await expect(page.getByRole('region', { name: 'Cost' })).toContainText(
      new RegExp(`Today\\$[\\d,]+\\.\\d{2}${runsToday} sessions?`),
    );

    // The triage that ended, deleted after asking: it leaves the list.
    await page.goto(`${TRIAGE}/${triageId}`);
    await detail.getByRole('button', { name: 'Delete this triage' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete this triage?' });
    await expect(confirm.getByText(/Its cost stays in the totals/)).toBeVisible();
    await confirm.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Triage deleted')).toBeVisible();
    await expect(sidebar.locator(`a[href="${TRIAGE}/${triageId}"]`)).toHaveCount(0);

    // Under 1,100 px the triage chosen is a sheet that Details opens.
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByRole('dialog', { name: 'Triage' })).toBeVisible();
  });
});

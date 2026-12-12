import { expect, test } from './support/answers';
import { signIn, StackApi } from './support/stack-api';
import type { PlanRow } from './support/support.interface';

// Publish of a plan whose repositories have no Documentation, in the browser: the question names
// the ADR left out, and once the member agrees the plan is published without it.

// A repository of the fake Bitbucket with no Documentation: no page for the plan's ADR.
const REPOSITORY = 'acme/service-60';

// Publish without a Documentation: the tickets go to the tracker, the ADRs and domain terms the
// documentation has no page for are left out once the member agrees.
test.describe('Plans: Publish without a Documentation', () => {
  test('Given a plan with a ticket and an ADR whose repositories have no Documentation, when the member publishes it, then the question names the ADR as left out and the plan is published without it', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    await api.write('PATCH', `/projects/${project.id}`, { enabled: true });

    // A plan with a ticket and an ADR, its planner's first turn cancelled: the stack runs no Runner.
    const plan = await api.create<PlanRow>('/plans', {
      title: 'Retry the refunds',
      projectIds: [project.id],
      brief: 'Retry a refund that timed out.',
    });
    expect(plan.activeRun, 'the planner’s first turn').not.toBeNull();
    await api.write('POST', `/runs/${plan.activeRun?.id}/cancel`, {});
    await api.write('POST', `/plans/${plan.id}/tickets`, {
      projectId: project.id,
      type: 'story',
      title: 'Retry a timed-out refund',
      impactedService: 'refunds',
      storyPoints: 3,
      description: 'Retry once, after a pause.',
    });
    await api.write('POST', `/plans/${plan.id}/adrs`, {
      title: 'Retry with backoff',
      tags: ['refunds', 'resilience'],
      body: 'Retry once, after a pause.',
    });

    await page.goto(`/plans/${plan.id}`);
    // At the foot of the detail pane, it names what it writes: the ADR is left out.
    await page
      .getByRole('complementary', { name: 'Details' })
      .getByRole('button', { name: 'Publish 1 ticket' })
      .click();

    // The question counts the ticket, and names the ADR it leaves out.
    const question = page.getByRole('alertdialog', { name: 'Publish 1 draft?' });
    await expect(question).toContainText('1 ADR or domain term will not be published');
    await question.getByRole('button', { name: 'Publish without them' }).click();

    // Publishing: the publisher's session is queued, and Publish was not refused.
    await expect(page.getByText('Publishing').first()).toBeVisible();
    await expect(page.getByText(/has a Documentation: choose one/)).toHaveCount(0);
  });
});

import { expect, test } from './support/answers';
import { forgetDeveloperRunner, seedDeveloperRunner } from './support/runners';
import { seedRefusedSession } from './support/runs';
import { signIn } from './support/stack-api';
// The run page of a session whose Runner refused its job (D137), seeded with the error the API
// writes from the Runner's `not_started`: Failed, what the Runner could not read and that Tillerly
// Desktop is to be updated, with no command of npm (D187); and Settings › This machine over the member's
// Runner seeded by its last hello, removed after the test: one of version 1 too old and stopped,
// saying to update Tillerly Desktop there, one of version 2 not.

const SESSION_ID = 'e2e-refused-session';

// What the member's Runner said of a job it could not read (D137): the paths, and how to update —
// Tillerly Desktop, never a command of npm (D187).
const UPDATE = 'update Tillerly Desktop, then open it again';
const REFUSAL = `This machine cannot read policy.git.access of this job: ${UPDATE}`;
const NPM = /npm i -g|npx -y/;

// A session whose Runner refused its job at once, rather than leaving it to time out (D137).
test.describe('The run page: a job its Runner could not read (D137)', () => {
  test('Given a session whose Runner refused its job, when the member opens its page, then it says the session failed, with what the Runner could not read and that Tillerly Desktop is to be updated', async ({
    page,
  }) => {
    await signIn(page);
    await seedRefusedSession({ id: SESSION_ID, error: REFUSAL });

    await page.goto(`/runs/${SESSION_ID}`);

    const notice = page.getByRole('alert').filter({ hasText: 'Failed' });
    await expect(notice).toContainText('This machine cannot read policy.git.access of this job');
    await expect(notice).toContainText(UPDATE);
    await expect(notice).not.toContainText(NPM);
  });
});

// What a member meets whose Runner was published before D137 (0.1.0, 0.2.0: version 1 of the channel),
// and once it is updated.
test.describe('Settings › This machine: a Runner published before D137', () => {
  test.afterEach(() => forgetDeveloperRunner());

  test('Given the member’s Runner whose last hello spoke version 1, when they open Settings › This machine, then it is too old and stopped, saying to update Tillerly Desktop there, with no command; once a hello of version 2 is recorded, it is not', async ({
    page,
  }) => {
    await signIn(page);
    await seedDeveloperRunner({ name: 'acme-laptop', version: '0.2.0', protocolVersion: 1 });

    await page.goto('/settings/runner');

    const outdated = page
      .getByRole('alert')
      .filter({ hasText: 'is too old for this control plane' });
    await expect(outdated).toContainText(
      'acme-laptop is too old for this control plane, and stopped',
    );
    await expect(outdated).toContainText('Update Tillerly Desktop there, then open it again.');
    await expect(outdated).not.toContainText(NPM);

    await seedDeveloperRunner({ name: 'acme-laptop', version: '0.3.0', protocolVersion: 2 });
    await page.reload();

    await expect(page.getByText('acme-laptop · Tillerly 0.3.0')).toBeVisible();
    await expect(page.getByText('is too old for this control plane')).toHaveCount(0);
  });
});

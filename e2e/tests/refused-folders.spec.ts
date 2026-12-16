import { mkdirSync, mkdtempSync, realpathSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { API_URL } from '../stack/stack.constants';
import { expect, test } from './support/answers';
import {
  answerQuestions,
  askedBy,
  commandsOf,
  DASHBOARD_ORIGIN,
  launchRunnerApp,
  machineOf,
  machineStateOf,
  removeHome,
  signInInApp,
  dashboardOf,
  stopFakeService,
  stubDesktop,
} from './support/runner-app';
import { forgetDeveloperRunner } from './support/runners';
import { followUpsOf, seedFolderRefusal } from './support/session-stops';
import { signIn, StackApi } from './support/stack-api';

// The folders a session was refused, allowed from its own page (D206): in Tillerly Desktop, over the fake
// Runner and a real link on this machine. A link's folder is read on the machine and named in the
// application's dialog, which a page cannot press; not confirmed, nothing changes; once every folder is
// allowed, the ticket the refusal stopped starts again by itself. In a browser, the page says where.
const REPOSITORY = 'acme/service-60';
const TICKET = 'ACME-573';
const RUN = 'e2e-refused-folders';
const READY_MS = 30_000;

test.describe('A session refused a folder (D206)', () => {
  test.beforeEach(() => forgetDeveloperRunner());

  test.afterEach(() => forgetDeveloperRunner());

  test('Given a session refused a link and a tool’s folder, when its member opens it in a browser, then both are listed with where they are allowed; in Tillerly Desktop each is allowed once confirmed, the dialog naming where the link leads, and the ticket starts again after the second, by itself', async ({
    page,
  }) => {
    test.setTimeout(READY_MS * 5);
    // Short: a Unix socket's path is 104 bytes at most on macOS.
    const home = mkdtempSync('/tmp/tl-e2e-fold-');
    const outside = join(realpathSync(home), 'design-system');
    const link = join(home, 'shared');
    const cache = join(home, '.m2', 'repository');
    mkdirSync(outside);
    symlinkSync(outside, link);

    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    await seedFolderRefusal({
      runId: RUN,
      projectId: project.id,
      ticketKey: TICKET,
      failure: `The run could not start: ${link} is a link to a folder outside this session's working folders`,
      folders: [
        { kind: 'link', path: link },
        { kind: 'cache', path: cache },
      ],
    });

    // In a browser: the folders, and where they are allowed.
    await page.goto(`/runs/${RUN}`);
    const listed = page.getByRole('region', { name: 'Refused folders' });
    await expect(listed.getByText(link, { exact: true })).toBeVisible();
    await expect(listed).toContainText(
      'Open this page in Tillerly Desktop on that machine to allow them.',
    );
    await expect(listed.getByRole('button')).toHaveCount(0);

    const app = await launchRunnerApp(home, API_URL, process.execPath);
    try {
      await stubDesktop(app);
      await signInInApp(await dashboardOf(app));
      const window = await machineOf(app);
      await expect(machineStateOf(window)).toHaveText('Ready', { timeout: READY_MS });
      await window.goto(`${DASHBOARD_ORIGIN}/runs/${RUN}`);
      const refused = window.getByRole('region', { name: 'Refused folders' });
      const allowLink = refused.getByRole('button', { name: `Allow this folder: ${link}` });
      const allowCache = refused.getByRole('button', { name: `Allow this folder: ${cache}` });
      await allowLink.scrollIntoViewIfNeeded();
      const queued = await followUpsOf(TICKET);

      // Not confirmed: nothing is changed, and it can be asked again.
      await answerQuestions(app, false);
      await expect(allowLink).toBeVisible();
      await allowLink.click();
      await expect(refused.getByText('Nothing was changed.')).toBeVisible();
      await expect(allowLink).toBeEnabled();

      // Confirmed, the dialog naming the folder the link leads to; the other still refused, nothing starts.
      await answerQuestions(app, true);
      await allowLink.click();
      await expect(refused.getByText('Allowed from the next session')).toHaveCount(1);
      await expect(refused.getByText('Nothing was changed.')).toHaveCount(0);
      expect(await followUpsOf(TICKET)).toBe(queued);

      await expect(allowCache).toBeVisible();
      await allowCache.click();
      const restarted = refused.getByText('Its ticket starts again: a new session is queued.');
      await restarted.scrollIntoViewIfNeeded();
      await expect(restarted).toBeVisible();
      await expect(refused.getByText('Allowed from the next session')).toHaveCount(2);
      expect(await followUpsOf(TICKET)).toBe(queued + 1);

      expect((await askedBy(app)).map(({ title }) => title)).toEqual([
        `Let your sessions follow links into ${outside}?`,
        `Let your sessions follow links into ${outside}?`,
        `Let your sessions write in ${cache}?`,
      ]);
      expect(
        commandsOf(home)
          .map(({ args }) => args)
          .filter(([word]) => word === 'config'),
      ).toEqual([
        ['config', 'link-allow', 'add', outside],
        ['config', 'cache', 'add', cache],
      ]);
    } finally {
      await app.close();
      stopFakeService(home);
      removeHome(home);
    }
  });
});

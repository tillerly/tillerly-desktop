import { expect, test } from './support/answers';
import { signIn, StackApi } from './support/stack-api';
import {
  answersOf,
  followUpsOf,
  resumeMeanwhile,
  seedFailedSession,
  seedStoppedSession,
} from './support/session-stops';
import { WORK } from './support/work';

// A resolver's session that stopped, end to end (D159), seeded in the stack's database (the stack
// runs no Runner): answered on Work — the answers kept in order and one follow-up queued —; refused
// `TICKET_NOT_WAITING` once its ticket was resumed meanwhile, nothing kept nor queued; and a session
// that failed because an MCP server it was given did not load (D182), whose Fix it leads to
// Settings › Connectors.
//
// The stopped session with two questions on an enabled project (`seedStoppedSession`), Work opened
// at its item — its row in Needs you, "Resolver 1 stopped: 2 questions", the first recommendation
// picked, no Mark as done —, another answer picked to the second, Answer and resume: the toast, the
// row gone, both answers kept in order (`answersOf`) and one follow-up queued on its ticket
// (`followUpsOf`). A ticket resumed meanwhile: the API's message under the button naming the
// ticket, the pick kept, the row still in Needs you. The failed session (`seedFailedSession`: its
// human action with `failure_kind` `servers_missing` and the Runner's words): "Resolver 1 could not
// go on", the words, Fix it on Settings › Connectors leading there.
//
// The tickets and the human actions of these tests are on this repository's project, a ticket each.
const REPOSITORY = 'acme/service-59';
const TICKET = 'ACME-459';
const REFUSED_TICKET = 'ACME-461';
const FAILED_TICKET = 'ACME-463';

// A resolver's session that stops asks its member, not the ticket (D159): its questions are
// answered on Work, the recommendation picked, and the answers resume the ticket at once.
test.describe('A session that stopped asks its member on Work (D159)', () => {
  test('Given a resolver’s session that stopped on its ticket with two questions, when the member keeps the first recommendation, picks another answer to the second and clicks Answer and resume, then both are kept, the item leaves Needs you and the ticket resumes', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    const id = await seedStoppedSession({
      projectId: project.id,
      ticketKey: TICKET,
      tried: 'Implemented the CSV export; the totals need a currency the ticket does not say.',
      questions: [
        {
          question: 'Which currency for the totals?',
          recommendation: "EUR, the account's",
          why: "The ticket's examples are in €",
          options: ["Each invoice's own currency"],
        },
        {
          question: 'Keep the old /export endpoint?',
          recommendation: 'Keep it, deprecated',
          why: 'Two integrations still call it',
          options: ['Remove it'],
        },
      ],
    });

    await page.goto(`${WORK}/${id}`);
    const needsYou = page.getByRole('region', { name: 'Needs you' });
    await expect(
      needsYou.getByRole('link', { name: /Which currency for the totals\?/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Resolver 1 stopped: 2 questions' }),
    ).toBeVisible();
    // Each question starts on its recommendation: accepting it is one click.
    const first = page.getByRole('radiogroup', { name: /Which currency for the totals\?/ });
    await expect(first.getByRole('radio', { name: /EUR, the account's/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Mark as done' })).toHaveCount(0);
    const second = page.getByRole('radiogroup', { name: /Keep the old \/export endpoint\?/ });
    await second.getByRole('radio', { name: 'Remove it' }).click();
    await page.getByRole('button', { name: 'Answer and resume' }).click();

    await expect(page.getByText(`Answered: ${TICKET} resumes`)).toBeVisible();
    await expect(
      needsYou.getByRole('link', { name: /Which currency for the totals\?/ }),
    ).toHaveCount(0);
    expect(await answersOf(id)).toEqual(["EUR, the account's", 'Remove it']);
    expect(await followUpsOf(TICKET)).toBe(1);
  });

  test('Given a stopped session whose ticket was resumed meanwhile, when the member clicks Answer and resume, then the API refuses it, the page says why under the button naming the ticket, and nothing is kept or queued', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    const id = await seedStoppedSession({
      projectId: project.id,
      ticketKey: REFUSED_TICKET,
      tried: 'Added the retry; the backoff the ticket wants is not said.',
      questions: [
        {
          question: 'Which backoff between retries?',
          recommendation: 'Exponential, from 1 s',
          why: 'The other clients of the service do so',
          options: ['A fixed 5 s'],
        },
      ],
    });
    await resumeMeanwhile(REFUSED_TICKET);

    await page.goto(`${WORK}/${id}`);
    await page.getByRole('button', { name: 'Answer and resume' }).click();

    // The refusal under the button (another alert of the page may say the first test's queued run).
    await expect(page.getByRole('alert').filter({ hasText: REFUSED_TICKET })).toHaveText(
      `${REFUSED_TICKET} no longer waits for an answer: it was resumed or closed meanwhile`,
    );
    // The form stays, its pick kept, and the item is still the member's to read.
    await expect(
      page
        .getByRole('radiogroup', { name: /Which backoff between retries\?/ })
        .getByRole('radio', { name: /Exponential, from 1 s/ }),
    ).toBeChecked();
    await expect(
      page
        .getByRole('region', { name: 'Needs you' })
        .getByRole('link', { name: /Which backoff between retries\?/ }),
    ).toBeVisible();
    expect(await answersOf(id)).toEqual([null]);
    expect(await followUpsOf(REFUSED_TICKET)).toBe(0);
  });

  test('Given a resolver’s session stopped because an MCP server it was given did not load, when the member opens its item on Work, then it says why in its Runner’s words, and Fix it leads to Settings › Connectors (D182)', async ({
    page,
  }) => {
    await signIn(page);
    const api = new StackApi(page);
    await api.connectBitbucket();
    const [project] = await api.importRepositories([REPOSITORY]);
    const failure =
      'MCP servers this session is given did not load, so it was stopped before its agent worked: Atlassian (not loaded). Store a credential for its connector on the Connectors page, authorize it as a claude.ai connector on claude.ai, or check that its server answers';
    const id = await seedFailedSession({
      projectId: project.id,
      ticketKey: FAILED_TICKET,
      failureKind: 'servers_missing',
      failure,
    });

    await page.goto(`${WORK}/${id}`);
    await expect(page.getByRole('heading', { name: 'Resolver 1 could not go on' })).toBeVisible();
    await expect(page.getByText(failure)).toBeVisible();
    await page.getByRole('link', { name: 'Fix it on Settings › Connectors' }).click();

    // Connectors, opened on the connector it chose once its list is read (FirstConnectorRedirect):
    // the section, with its connector or before it.
    await expect(page).toHaveURL(/\/settings\/connectors(\/[^/?]+)?$/);
    await expect(page.getByRole('heading', { name: 'Connectors' }).first()).toBeVisible();
  });
});
